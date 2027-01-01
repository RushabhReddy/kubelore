import { createHash, randomBytes } from "node:crypto";
import type { User } from "./session";

const random = () => randomBytes(32).toString("base64url");

/** Where to send someone to sign in, and what to remember until they're back. */
export function startSignIn(clientId: string, callback: string) {
  const state = random(); // Proves that the answer belongs to this browser
  const verifier = random(); // Makes the code useless to anyone who intercepts it
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callback,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    // No scope: GitHub only tells us what's public
  }).toString();
  return { url: url.toString(), state, verifier };
}

type Code = { clientId: string; clientSecret: string; callback: string; code: string; verifier: string };

/** Asks GitHub who the code belongs to. The access it gives is used once and never saved. */
export async function whoSignedIn({ clientId, clientSecret, callback, code, verifier }: Code): Promise<User> {
  const answer = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret, redirect_uri: callback, code, code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const { access_token: token } = await answer.json();
  if (!token) throw new Error("GitHub refused the code");

  const profile = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "kubelore" },
    signal: AbortSignal.timeout(10_000),
  });
  const { id, login } = await profile.json();
  // The number, because a name can be given up and taken by someone else
  if (!profile.ok || !Number.isSafeInteger(id) || typeof login !== "string") throw new Error("GitHub sent no profile");
  return { id, name: login };
}
