import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, test } from "node:test";
import { startSignIn, whoSignedIn } from "../src/auth/github.ts";
import { createSession, readSession, SESSION_SECONDS } from "../src/auth/session.ts";
import { loginSettings } from "../src/auth/settings.ts";

const secret = "s".repeat(32);
const ann = { id: 1, name: "ann" };

test("a session says who someone is, until it ends", () => {
  const session = createSession(ann, secret, 0);
  assert.deepEqual(readSession(session, secret, 1), ann);
  assert.equal(readSession(session, secret, SESSION_SECONDS * 1000), null);
});

test("a changed or made-up session is refused", () => {
  const [text, signature] = createSession(ann, secret).split(".");
  const other = Buffer.from(JSON.stringify({ id: 2, name: "bob", until: Date.now() * 2 })).toString("base64url");
  for (const session of [undefined, "", ".", text, `${text}.`, `${other}.${signature}`, `${text}.${signature}.x`, `${text}.AAAA`])
    assert.equal(readSession(session, secret), null);
  assert.equal(readSession(`${text}.${signature}`, "t".repeat(32)), null);
});

test("login is optional only on your own computer", () => {
  const all = { GITHUB_CLIENT_ID: "a", GITHUB_CLIENT_SECRET: "b", SESSION_SECRET: secret };
  assert.equal(loginSettings({}), null);
  assert.equal(loginSettings({ GITHUB_CLIENT_ID: "", SITE_HOST: "", SESSION_SECRET: secret }), null);
  assert.equal(loginSettings(all).clientId, "a");
  assert.throws(() => loginSettings({ SITE_HOST: "kubelore.example.com" }));
  for (const name of Object.keys(all)) assert.throws(() => loginSettings({ ...all, [name]: "" }));
  assert.throws(() => loginSettings({ ...all, SESSION_SECRET: "short" }));
});

test("signing in starts at GitHub, with new secrets each time", () => {
  const { url, state, verifier } = startSignIn("id", "http://localhost:3100/auth/callback");
  const { origin, searchParams } = new URL(url);
  assert.equal(origin, "https://github.com");
  assert.equal(searchParams.get("state"), state);
  assert.equal(searchParams.get("code_challenge"), createHash("sha256").update(verifier).digest("base64url"));
  assert.ok(!url.includes(verifier));
  assert.notEqual(startSignIn("id", "x").state, state);
});

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const signIn = (...answers) => {
  globalThis.fetch = async () => answers.shift();
  return whoSignedIn({ clientId: "id", clientSecret: "x", callback: "c", code: "code", verifier: "v" });
};

test("GitHub says who signed in", async () => {
  const user = await signIn(Response.json({ access_token: "t" }), Response.json({ id: 1, login: "ann", email: "a@example.com" }));
  assert.deepEqual(user, ann); // Nothing else is kept
});

test("nobody is signed in if GitHub refuses", async () => {
  await assert.rejects(signIn(Response.json({ error: "bad_verification_code" })));
  await assert.rejects(signIn(Response.json({ access_token: "t" }), Response.json({ message: "Bad credentials" }, { status: 401 })));
});
