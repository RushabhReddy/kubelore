import { getCookie, SESSION } from "./cookies";
import { readSession } from "./session";
import { loginSettings } from "./settings";

/** Whose chats and practice this request is about, or null if they have to sign in first. */
export function ownerOf(request: Request): string | null {
  const settings = loginSettings();
  if (!settings) return "local";
  const user = readSession(getCookie(request, SESSION), settings.sessionSecret);
  return user && `github:${user.id}`;
}
