import { ownerOf } from "@/auth/visitor";
import { API_URL } from "@/chat/backend";
import { createLimiter } from "@/chat/limit";

const allow = createLimiter({ perMinute: 20, perDay: 100, totalPerDay: 1000 });

export async function POST(request: Request) {
  const owner = ownerOf(request);
  if (!owner) return new Response("Sign in first", { status: 401 });
  if (!allow(owner)) return new Response("Too much feedback", { status: 429 });
  try {
    const upstream = await fetch(`${API_URL}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Owner": owner },
      body: await request.text(),
    });
    return new Response(null, { status: upstream.ok ? 204 : upstream.status });
  } catch {
    return new Response("Backend unreachable", { status: 502 });
  }
}
