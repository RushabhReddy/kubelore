/**
 * Is this request from Kubelore's own pages? Without this check, any website you visit could read your chats
 * and use up your AI limits, because it can send requests to localhost too.
 */
export function isOwnRequest(headers: Headers, siteHost = process.env.SITE_HOST) {
  const host = headers.get("host") ?? "";
  // A site can point its own name at your computer, so the name has to be one we know
  const known = siteHost ? host === siteHost : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  if (!known) return false;

  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = headers.get("origin");
  return !origin || origin.replace(/^https?:\/\//, "") === host;
}
