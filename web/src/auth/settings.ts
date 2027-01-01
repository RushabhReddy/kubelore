type Settings = { clientId: string; clientSecret: string; sessionSecret: string };

/**
 * Login is optional on your own computer: null means there is none, and everything belongs to one person.
 * With a public address or half of the settings it stops working instead, so it can't be online without a login.
 */
export function loginSettings(env: Record<string, string | undefined> = process.env): Settings | null {
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret, SESSION_SECRET: sessionSecret } = env;
  if (!clientId && !clientSecret && !env.SITE_HOST) return null;
  if (!clientId || !clientSecret || !sessionSecret || sessionSecret.length < 32)
    throw new Error("Login needs GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and a SESSION_SECRET of at least 32 characters");
  return { clientId, clientSecret, sessionSecret };
}
