import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGroup } from "@/diff/viewer";
import { untrackedPatch } from "@/diff/patch";

const modified = ["diff --git a/app/test/x_test.exs b/app/test/x_test.exs", "index 1111111..2222222 100644", "--- a/app/test/x_test.exs", "+++ b/app/test/x_test.exs", "@@ -1 +1 @@", "-old", "+new", ""].join("\n");

test("diff files follow the file-tree order, not modified-then-new", () => {
  const items = parseGroup({ id: "unstaged", patch: modified + untrackedPatch("app/lib/new.ex", "defmodule New do\nend\n") });
  assert.deepEqual(items.map((item) => [item.path, item.code]), [["app/lib/new.ex", "A"], ["app/test/x_test.exs", "M"]]);
});
