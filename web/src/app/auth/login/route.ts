import { redirect, setCookie, SIGNING_IN } from "@/auth/cookies";
import { startSignIn } from "@/auth/github";
import { loginSettings } from "@/auth/settings";
import { siteOf } from "@/chat/guard";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const settings = loginSettings();
  if (!settings) return new Response("Not found", { status: 404 });
  const site = siteOf(request.headers);
  // GitHub only knows the other name for this computer, and cookies don't move between the two
  if (site.startsWith("http://127.0.0.1")) return redirect(`${site.replace("127.0.0.1", "localhost")}/`);
  const { url, state, verifier } = startSignIn(settings.clientId, `${site}/auth/callback`);
  return redirect(url, setCookie(SIGNING_IN, `${state}.${verifier}`, 600));
}
