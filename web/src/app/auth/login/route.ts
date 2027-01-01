import { redirect, setCookie, SIGNING_IN } from "@/auth/cookies";
import { startSignIn } from "@/auth/github";
import { loginSettings } from "@/auth/settings";
import { siteOf } from "@/chat/guard";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const settings = loginSettings();
  if (!settings) return new Response("Not found", { status: 404 });
  const { url, state, verifier } = startSignIn(settings.clientId, `${siteOf(request.headers)}/auth/callback`);
  return redirect(url, setCookie(SIGNING_IN, `${state}.${verifier}`, 600));
}
