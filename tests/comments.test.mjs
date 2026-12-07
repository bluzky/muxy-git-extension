import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePatchFiles } from "@pierre/diffs";
import { addReply, codeAt, isReviewFile, reviewFile, commentsFor, createComment, createReply, formatForAgent, readComments, removeComment, selectionRange, serializeComments, updateComment } from "@/diff/comments-model";

const PATCH = `diff --git a/lib/a.ex b/lib/a.ex
index 1111111..2222222 100644
--- a/lib/a.ex
+++ b/lib/a.ex
@@ -10,4 +10,5 @@ defmodule A do
   def one, do: 1
-  def two, do: 2
+  def two, do: :two
+  def three, do: 3
   def four, do: 4
   def five, do: 5
@@ -40,2 +41,2 @@ defmodule A do
-  old_tail()
+  new_tail()
   :ok
`;

const fileDiff = parsePatchFiles(PATCH)[0].files[0];

test("codeAt reads new-side lines across hunks", () => {
  assert.equal(codeAt(fileDiff, "additions", 11, 12), "  def two, do: :two\n  def three, do: 3");
  assert.equal(codeAt(fileDiff, "additions", 14, 14), "  def five, do: 5");
  assert.equal(codeAt(fileDiff, "additions", 41, 42), "  new_tail()\n  :ok");
});

test("codeAt reads old-side lines", () => {
  assert.equal(codeAt(fileDiff, "deletions", 11, 11), "  def two, do: 2");
  assert.equal(codeAt(fileDiff, "deletions", 40, 40), "  old_tail()");
});

test("codeAt skips lines outside the diff", () => {
  assert.equal(codeAt(fileDiff, "additions", 1, 2), "");
});

test("selectionRange orders lines and collapses cross-side ranges", () => {
  assert.deepEqual(selectionRange({ start: 14, end: 11, side: "additions" }), { side: "additions", startLine: 11, endLine: 14 });
  assert.deepEqual(selectionRange({ start: 11, end: 12, side: "deletions", endSide: "additions" }), { side: "additions", startLine: 12, endLine: 12 });
  assert.deepEqual(selectionRange({ start: 5, end: 5 }), { side: "additions", startLine: 5, endLine: 5 });
});

const comment = (overrides) =>
  createComment({ id: "c1", group: "unstaged", path: "lib/a.ex", side: "additions", startLine: 11, endLine: 12, code: "x", body: " Fix it. ", now: "t", ...overrides });

test("createComment stores readable sides and trims the body", () => {
  const created = comment({ side: "deletions" });
  assert.equal(created.side, "old");
  assert.equal(created.body, "Fix it.");
});

test("comments round-trip through the JSON file and fill in defaults", () => {
  const saved = serializeComments([comment()]);
  assert.deepEqual(readComments(saved), { comments: [comment()] });
  assert.deepEqual(readComments('{"comments":[{"id":"x","path":"a","endLine":1}]}').comments[0], { id: "x", path: "a", endLine: 1, status: "open", replies: [] });
  assert.deepEqual(readComments('{"comments":[{"id":"x"}]}'), { comments: [] });
  assert.deepEqual(readComments(""), { comments: [] });
});

test("readComments reports unreadable files instead of returning nothing", () => {
  assert.ok(readComments("{ broken").error);
  assert.equal(readComments('{"items":[]}').error, 'there is no "comments" list');
});

test("replies, status changes and removal leave other comments alone", () => {
  const list = [comment(), comment({ id: "c2" })];
  const replied = addReply(list, "c1", createReply(" Done. ", "t2", "agent"));
  assert.deepEqual(replied[0].replies, [{ author: "agent", body: "Done.", createdAt: "t2" }]);
  assert.equal(replied[1], list[1]);
  assert.equal(updateComment(replied, "c1", { status: "resolved" })[0].status, "resolved");
  assert.deepEqual(removeComment(list, "c1").map((c) => c.id), ["c2"]);
});

test("commentsFor matches path and group", () => {
  const list = [comment(), comment({ id: "c2", group: "staged" }), comment({ id: "c3", path: "b.ex" })];
  assert.deepEqual(
    commentsFor(list, { path: "lib/a.ex", group: "unstaged" }).map((c) => c.id),
    ["c1"],
  );
});

test("formatForAgent copies open comments with their thread and reply instructions", () => {
  const text = formatForAgent(
    [
      comment({ id: "b", path: "z.md", startLine: 3, endLine: 3, code: "use ``` here", body: "Second" }),
      { ...comment({ id: "a", code: "  def two, do: :two", body: "First\nmore" }), replies: [createReply("Done.\nSee line 12.", "t", "agent"), createReply("Also the doc.", "t")] },
      { ...comment({ id: "z" }), status: "resolved" },
    ],
    "/repo/.muxy/review-comments.json",
  );
  assert.equal(
    text,
    [
      "Please address these review comments on my code changes:",
      "",
      "1. [a] `lib/a.ex` lines 11–12 (new):",
      "   ```ex",
      "     def two, do: :two",
      "   ```",
      "   First",
      "   more",
      "   Thread so far:",
      "   - Agent: Done.",
      "     See line 12.",
      "   - You: Also the doc.",
      "",
      "2. [b] `z.md` line 3 (new):",
      "   ````md",
      "   use ``` here",
      "   ````",
      "   Second",
      "",
      "When you have handled a comment, reply to it in /repo/.muxy/review-comments.json:",
      'append {"author": "agent", "body": "<what you changed, or why not>", "createdAt": "<ISO 8601 time>"}',
      'to that comment\'s "replies" (find it by its [id]), then set its "status" to "resolved",',
      'or to "wont-fix" if you decided not to change it. Keep the file valid JSON and leave every other field as it is.',
      "",
    ].join("\n"),
  );
});

test("reviewFile keeps one file per branch, with branch folders", () => {
  assert.equal(reviewFile("feat/UP-6128-run-job"), ".muxy/review/branch/feat/UP-6128-run-job.json");
  assert.equal(reviewFile("main"), ".muxy/review/branch/main.json");
  assert.equal(reviewFile("../../etc/x"), ".muxy/review/branch/etc/x.json");
  assert.equal(reviewFile(""), ".muxy/review/branch/unknown.json");
});

test("isReviewFile spots review files in file events", () => {
  assert.ok(isReviewFile("/repo/.muxy/review/feat/a.json"));
  assert.ok(!isReviewFile("/repo/.muxy/review/.gitignore"));
  assert.ok(!isReviewFile("/repo/src/review/a.json"));
});
