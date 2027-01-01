import { getCookie, redirect, SESSION, setCookie, SIGNING_IN } from "@/auth/cookies";
import { whoSignedIn } from "@/auth/github";
import { createSession, SESSION_SECONDS } from "@/auth/session";
import { loginSettings } from "@/auth/settings";
import { siteOf } from "@/chat/guard";

export const dynamic = "force-dynamic";

/** GitHub sends people back here. */
export async function GET(request: Request) {
  const settings = loginSettings();
  if (!settings) return new Response("Not found", { status: 404 });

  const done = setCookie(SIGNING_IN, "", 0);
  const answer = new URL(request.url).searchParams;
  const [state, verifier] = getCookie(request, SIGNING_IN)?.split(".") ?? [];
  const code = answer.get("code");
  if (answer.get("error") === "access_denied") return redirect("/", done); // They changed their mind
  if (!state || !verifier || !code || answer.get("state") !== state) return redirect("/?signin=failed", done);

  try {
    const user = await whoSignedIn({ ...settings, callback: `${siteOf(request.headers)}/auth/callback`, code, verifier });
    return redirect("/", done, setCookie(SESSION, createSession(user, settings.sessionSecret), SESSION_SECONDS));
  } catch (error) {
    console.error("Sign-in failed:", (error as Error).message);
    return redirect("/?signin=failed", done);
  }
}
