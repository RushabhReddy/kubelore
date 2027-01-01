type Limits = { perMinute: number; perDay: number; totalPerDay: number };

// Counts live in memory: they reset on restart and assume a single web container.
export function createLimiter({ perMinute, perDay, totalPerDay }: Limits) {
  const visitors = new Map<string, { minute: number; inMinute: number; inDay: number }>();
  let day = -1;
  let total = 0;

  return function allow(visitor: string, now = Date.now()) {
    const today = Math.floor(now / 86_400_000);
    const minute = Math.floor(now / 60_000);
    if (today !== day) {
      day = today;
      total = 0;
      visitors.clear();
    }
    const seen = visitors.get(visitor) ?? { minute, inMinute: 0, inDay: 0 };
    if (seen.minute !== minute) Object.assign(seen, { minute, inMinute: 0 });
    if (total >= totalPerDay || seen.inDay >= perDay || seen.inMinute >= perMinute) return false;
    seen.inMinute++;
    seen.inDay++;
    total++;
    visitors.set(visitor, seen);
    return true;
  };
}

// The proxy in front adds the real address last. Anything before it can be made up by the visitor.
export function visitorOf(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}
