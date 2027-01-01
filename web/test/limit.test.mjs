import assert from "node:assert/strict";
import test from "node:test";
import { createLimiter } from "../src/chat/limit.ts";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;

test("limits each visitor per minute", () => {
  const allow = createLimiter({ perMinute: 2, perDay: 10, totalPerDay: 100 });
  assert.deepEqual([allow("a", 0), allow("a", 1), allow("a", 2)], [true, true, false]);
  assert.equal(allow("b", 2), true);
  assert.equal(allow("a", MINUTE), true);
});

test("limits each visitor per day", () => {
  const allow = createLimiter({ perMinute: 10, perDay: 2, totalPerDay: 100 });
  assert.deepEqual([0, 1, 2].map((m) => allow("a", m * MINUTE)), [true, true, false]);
  assert.equal(allow("a", DAY), true);
});

test("limits all visitors together, and refused requests don't count", () => {
  const allow = createLimiter({ perMinute: 1, perDay: 10, totalPerDay: 2 });
  assert.deepEqual([allow("a", 0), allow("a", 0), allow("b", 0), allow("c", 0)], [true, false, true, false]);
  assert.equal(allow("c", DAY), true);
});
