import assert from "node:assert/strict";
import test from "node:test";
import { viewOf } from "../src/chat/path.ts";

test("addresses lead to the right screen", () => {
  assert.deepEqual(viewOf("/"), { name: "chat", id: null });
  assert.deepEqual(viewOf("/c/ab12"), { name: "chat", id: "ab12" });
  for (const path of ["/c", "/c/a/b", "/c/a%2Fb", "/other", "/c/ab12/"]) assert.equal(viewOf(path).name, "missing", path);
});
