import { isOwnRequest } from "@/chat/guard";

// Runs before every API request
export const config = { matcher: "/api/:path*" };

export function proxy(request: Request) {
  if (!isOwnRequest(request.headers)) return new Response("Forbidden", { status: 403 });
}
