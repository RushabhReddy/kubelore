import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByDay } from "../src/chat/when.ts";

const now = new Date(2027, 0, 2, 0, 30);
const at = (...date) => ({ updated_at: new Date(...date).toISOString() });
const names = (chats) => groupByDay(chats, now).map((group) => `${group.name} ${group.chats.length}`);

test("chats are grouped by calendar day, not by hours ago", () => {
  assert.deepEqual(names([at(2027, 0, 2, 0, 10), at(2027, 0, 1, 23, 50), at(2027, 0, 1, 0, 0)]), ["Today 1", "Yesterday 2"]);
});

test("older chats, across a new year", () => {
  assert.deepEqual(names([at(2026, 11, 31), at(2026, 11, 27), at(2026, 11, 26, 23, 59), at(2025, 0, 2)]), ["Last 7 days 2", "Earlier 2"]);
});

test("empty groups are left out, and a clock that's ahead still counts as today", () => {
  assert.deepEqual(names([]), []);
  assert.deepEqual(names([at(2027, 0, 2, 0, 45)]), ["Today 1"]);
});
