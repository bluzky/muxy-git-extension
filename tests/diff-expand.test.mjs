import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGroup } from "@/diff/viewer";
import { combineFull, gapAfter, gapBefore, grow, hunkIndexOf, lastShownLine } from "@/diff/expand";

const oldText = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
const newText = oldText.replace("line 30\n", "changed 30\n");
const patch = ["diff --git a/x.ex b/x.ex", "index 1111111..2222222 100644", "--- a/x.ex", "+++ b/x.ex", "@@ -27,7 +27,7 @@", " line 27", " line 28", " line 29", "-line 30", "+changed 30", " line 31", " line 32", " line 33", ""].join("\n");
const [item] = parseGroup({ id: "g", patch });

test("the patch alone knows the gap above a hunk but not below it", () => {
  assert.equal(gapBefore(item.fileDiff, 0, new Map()), 26);
  assert.equal(gapAfter(item.fileDiff, new Map()), null);
});

test("full contents make the diff expandable and keep git's hunks", () => {
  const full = combineFull(item, oldText, newText);
  assert.equal(full.isPartial, false);
  assert.equal(full.hunks.length, 1);
  assert.equal(gapAfter(full, new Map()), 27);
  assert.equal(lastShownLine(full, new Map()), 33);
});

test("contents that don't match the patch are rejected", () => {
  assert.equal(combineFull(item, "other\n", "text\n"), null);
});

test("each click reveals 20 lines, and 'all' reveals the rest", () => {
  let region = grow(undefined, "above", 26);
  assert.deepEqual(region, { fromStart: 0, fromEnd: 20 });
  region = grow(region, "below", gapBefore(item.fileDiff, 0, new Map([[0, region]])));
  assert.deepEqual(region, { fromStart: 6, fromEnd: 20 });
  assert.equal(gapBefore(item.fileDiff, 0, new Map([[0, region]])), 0);
  assert.deepEqual(grow(undefined, "all", 12), { fromStart: 12, fromEnd: 0 });
});

test("hunks are found by their header", () => {
  assert.equal(hunkIndexOf(item.fileDiff, "27:27"), 0);
  assert.equal(hunkIndexOf(item.fileDiff, "1:1"), -1);
});
