import { ownerOf } from "@/auth/visitor";
import { API_URL } from "@/chat/backend";
import { createLimiter } from "@/chat/limit";

export const dynamic = "force-dynamic";

// One question can take three AI calls, and the free models have daily limits.
const allow = createLimiter({ perMinute: 10, perDay: 40, totalPerDay: 300 });

// Proxied so the browser never needs the backend's address and CORS isn't involved.
export async function POST(request: Request) {
  const owner = ownerOf(request);
  if (!owner) return new Response("Sign in first", { status: 401 });
  if (!allow(owner)) return new Response("Too many questions", { status: 429 });
  try {
    const upstream = await fetch(`${API_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Owner": owner, Accept: "text/event-stream" },
      body: await request.text(),
      signal: request.signal,
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") ?? "text/plain",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return new Response("Backend unreachable", { status: 502 });
  }
}
