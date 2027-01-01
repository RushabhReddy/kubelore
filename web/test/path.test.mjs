import assert from "node:assert/strict";
import test from "node:test";
import { viewOf } from "../src/chat/path.ts";

test("addresses lead to the right screen", () => {
  assert.deepEqual(viewOf("/"), { name: "chat", id: null });
  assert.deepEqual(viewOf("/c/ab12"), { name: "chat", id: "ab12" });
  assert.deepEqual(viewOf("/practice"), { name: "practice" });
  assert.deepEqual(viewOf("/practice/fix-probe"), { name: "task", id: "fix-probe" });
  for (const path of ["/c", "/c/a/b", "/c/a%2Fb", "/other", "/practice/"]) assert.equal(viewOf(path).name, "missing", path);
});
