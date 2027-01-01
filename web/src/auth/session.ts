import { createHmac, timingSafeEqual } from "node:crypto";

export type User = { id: number; name: string };

const DAYS = 7;
export const SESSION_SECONDS = DAYS * 86_400;

const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest();

/** Who someone is, signed so that it can't be changed or made up. It's readable, so it holds nothing secret. */
export function createSession(user: User, secret: string, now = Date.now()) {
  const text = Buffer.from(JSON.stringify({ ...user, until: now + SESSION_SECONDS * 1000 })).toString("base64url");
  return `${text}.${sign(text, secret).toString("base64url")}`;
}

export function readSession(session: string | undefined, secret: string, now = Date.now()): User | null {
  const [text, signature, ...rest] = (session ?? "").split(".");
  if (!text || !signature || rest.length) return null;
  const given = Buffer.from(signature, "base64url");
  const right = sign(text, secret);
  if (given.length !== right.length || !timingSafeEqual(given, right)) return null;
  const { id, name, until } = JSON.parse(Buffer.from(text, "base64url").toString());
  return now < until ? { id, name } : null;
}
