import { API_URL } from "@/chat/backend";
import { createLimiter, visitorOf } from "@/chat/limit";

const allow = createLimiter({ perMinute: 20, perDay: 100, totalPerDay: 1000 });

export async function POST(request: Request) {
  if (!allow(visitorOf(request))) return new Response("Too much feedback", { status: 429 });
  try {
    const upstream = await fetch(`${API_URL}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
    });
    return new Response(null, { status: upstream.ok ? 204 : upstream.status });
  } catch {
    return new Response("Backend unreachable", { status: 502 });
  }
}
