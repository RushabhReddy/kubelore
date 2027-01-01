import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwnRequest, siteOf } from "../src/chat/guard.ts";

const ask = (headers, host) => isOwnRequest(new Headers({ host: "localhost:3100", ...headers }), host);

test("Kubelore's own pages and command line tools are allowed", () => {
  assert.ok(ask({}));
  assert.ok(ask({ host: "127.0.0.1:3100" }));
  assert.ok(ask({ origin: "http://localhost:3100", "sec-fetch-site": "same-origin" }));
});

test("other websites are refused", () => {
  assert.ok(!ask({ origin: "https://evil.example", "sec-fetch-site": "cross-site" }));
  assert.ok(!ask({ origin: "http://localhost:3000", "sec-fetch-site": "same-site" }));
  assert.ok(!ask({ origin: "null" }));
  assert.ok(!ask({ "sec-fetch-site": "cross-site" }));
});

test("a name that points at this computer isn't enough", () => {
  assert.ok(!ask({ host: "evil.example" }));
  assert.ok(!ask({ host: "localhost.evil.example" }));
});

test("online, only the site's own name works", () => {
  assert.ok(ask({ host: "kubelore.example.com", origin: "https://kubelore.example.com" }, "kubelore.example.com"));
  assert.ok(!ask({}, "kubelore.example.com"));
});

test("the address for GitHub to return to can't be made up", () => {
  const headers = new Headers({ host: "localhost:3100" });
  assert.equal(siteOf(headers, ""), "http://localhost:3100");
  assert.equal(siteOf(headers, "kubelore.example.com"), "https://kubelore.example.com");
});
