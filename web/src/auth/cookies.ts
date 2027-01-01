// A public address always uses https. Browsers then refuse these cookies from anyone but this exact site.
const online = Boolean(process.env.SITE_HOST);
const prefix = online ? "__Host-" : "";

export const SESSION = `${prefix}kubelore-session`;
export const SIGNING_IN = `${prefix}kubelore-signing-in`;

/** Scripts can't read it, and other websites can't send it along with their requests. */
export const setCookie = (name: string, value: string, seconds: number) =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${online ? "; Secure" : ""}`;

export function getCookie(request: Request, name: string) {
  const all = request.headers.get("cookie")?.split("; ") ?? [];
  return all.find((cookie) => cookie.startsWith(`${name}=`))?.slice(name.length + 1);
}

export function redirect(to: string, ...cookies: string[]) {
  const headers = new Headers({ Location: to, "Cache-Control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}
