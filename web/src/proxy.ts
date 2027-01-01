import { isKnownHost, isOwnRequest } from "@/chat/guard";

// Runs before every one of these requests
export const config = { matcher: ["/api/:path*", "/auth/:path*"] };

export function proxy(request: Request) {
  // People come back from GitHub here, which is another website. A secret in their cookie is checked instead.
  const returning = new URL(request.url).pathname === "/auth/callback";
  const allowed = returning ? isKnownHost(request.headers) : isOwnRequest(request.headers);
  if (!allowed) return new Response("Forbidden", { status: 403 });
}
