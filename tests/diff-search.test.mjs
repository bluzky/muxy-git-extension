import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGroup } from "@/diff/viewer";
import { findMatches } from "@/diff/search";

const patch = ["diff --git a/a.ex b/a.ex", "index 1111111..2222222 100644", "--- a/a.ex", "+++ b/a.ex", "@@ -10,3 +10,3 @@", " keep Foo", "-old foo foo", "+new FOO", " tail", ""].join("\n");
const items = parseGroup({ id: "g", patch });
const found = (query, caseSensitive) => findMatches(items, query, caseSensitive).map((m) => [m.side, m.lineNumber, m.column]);

test("finds every match with its side and file line number", () => {
  assert.deepEqual(found("foo"), [["additions", 10, 5], ["deletions", 11, 4], ["deletions", 11, 8], ["additions", 11, 4]]);
});

test("case-sensitive search matches exact case only", () => {
  assert.deepEqual(found("FOO", true), [["additions", 11, 4]]);
  assert.deepEqual(found("Foo", true), [["additions", 10, 5]]);
});

test("an empty query finds nothing and the limit caps results", () => {
  assert.deepEqual(found(""), []);
  assert.equal(findMatches(items, "o", false, 2).length, 2);
});

test("context matches carry the old-side line number for the split view", () => {
  assert.deepEqual(findMatches(items, "tail").map((m) => [m.side, m.lineNumber, m.twin]), [["additions", 12, 12]]);
  assert.equal(findMatches(items, "new")[0].twin, null);
});
