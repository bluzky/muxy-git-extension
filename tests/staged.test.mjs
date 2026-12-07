import { test } from "node:test";
import assert from "node:assert/strict";
import { newStagedIds } from "@/diff/staged";

const item = (group, path) => ({ id: `${group}:${path}`, group, path });

test("newStagedIds collapses every staged file on the first load", () => {
  const after = [item("staged", "a.ex"), item("staged", "b.ex"), item("unstaged", "c.ex")];
  assert.deepEqual(newStagedIds([], after), ["staged:a.ex", "staged:b.ex"]);
});

test("newStagedIds picks up files staged since the last load", () => {
  const before = [item("staged", "a.ex"), item("unstaged", "b.ex"), item("unstaged", "c.ex")];
  const after = [item("staged", "a.ex"), item("staged", "b.ex"), item("unstaged", "c.ex")];
  assert.deepEqual(newStagedIds(before, after), ["staged:b.ex"]);
});

test("newStagedIds leaves staged files that were already listed alone", () => {
  const before = [item("staged", "a.ex"), item("unstaged", "a.ex")];
  const after = [item("staged", "a.ex")];
  assert.deepEqual(newStagedIds(before, after), []);
});
