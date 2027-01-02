import { ownerOf } from "@/auth/visitor";
import { API_URL } from "@/chat/backend";
import { createLimiter } from "@/chat/limit";

export const dynamic = "force-dynamic";

const allow = createLimiter({ perMinute: 120, perDay: 5000, totalPerDay: 50000 });
// Only these reach the API. Chatting and feedback have their own files, with lower limits.
const known = /^(account|chats(\/[A-Za-z0-9-]{1,64})?|practice(\/[a-z0-9-]{1,64}(\/solution)?)?)$/;

async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!known.test(path)) return new Response("Not found", { status: 404 });
  const owner = ownerOf(request);
  if (!owner) return new Response("Sign in first", { status: 401 });
  if (!allow(owner)) return new Response("Too many requests", { status: 429 });
  try {
    const upstream = await fetch(`${API_URL}/${path}${new URL(request.url).search}`, {
      method: request.method,
      headers: { "Content-Type": "application/json", "X-Owner": owner },
      body: request.method === "POST" ? await request.text() : undefined,
    });
    return new Response(upstream.status === 204 ? null : upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Backend unreachable", { status: 502 });
  }
}

export { forward as DELETE, forward as GET, forward as POST };
