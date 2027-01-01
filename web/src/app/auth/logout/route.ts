import { SESSION, setCookie } from "@/auth/cookies";

export function POST() {
  return new Response(null, { status: 204, headers: { "Set-Cookie": setCookie(SESSION, "", 0) } });
}
