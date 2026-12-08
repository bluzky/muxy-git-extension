import { test } from "node:test";
import assert from "node:assert/strict";
import { comparePaths, compareNames } from "@/core/path-order";

test("names sort like the Files tree: lowercased, then raw", () => {
  assert.deepEqual(["b.ex", "a_b.ex", "a.ex", "B.ex", "a-b.ex"].sort(compareNames), ["a-b.ex", "a.ex", "a_b.ex", "B.ex", "b.ex"]);
});

test("paths list folders before files at every level", () => {
  const paths = ["lib/a.ex", "README.md", "lib/z/b.ex", "mix.exs", "lib/A/c.ex", "config/config.exs"];
  assert.deepEqual(paths.sort(comparePaths), ["config/config.exs", "lib/A/c.ex", "lib/z/b.ex", "lib/a.ex", "mix.exs", "README.md"]);
});
