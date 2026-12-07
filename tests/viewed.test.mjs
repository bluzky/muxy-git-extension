import { test } from "node:test";
import assert from "node:assert/strict";
import { viewedIds, viewedProgress } from "@/diff/viewed";

const items = [
  { id: "pr:a.ex", path: "a.ex" },
  { id: "pr:b.ex", path: "b.ex" },
  { id: "pr:c.ex", path: "c.ex" },
];
const states = { "a.ex": "VIEWED", "b.ex": "DISMISSED", "c.ex": "VIEWED" };

test("viewedIds lists viewed files, skipping ones already handled", () => {
  assert.deepEqual(viewedIds(items, states), ["pr:a.ex", "pr:c.ex"]);
  assert.deepEqual(viewedIds(items, states, new Set(["pr:a.ex"])), ["pr:c.ex"]);
});

test("viewedProgress counts only files still marked viewed", () => {
  assert.deepEqual(viewedProgress(items, states), { viewed: 2, total: 3 });
  assert.deepEqual(viewedProgress(items, {}), { viewed: 0, total: 3 });
});
