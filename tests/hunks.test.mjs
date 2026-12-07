import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HUNK_COMMANDS, canApplyHunks, filePatches, hunkKey, hunkPatch, splitHunks } from "@/diff/hunks";

const FILE = "diff --git a/a.txt b/a.txt\nindex 1..2 100644\n--- a/a.txt\n+++ b/a.txt\n";
const ONE = "@@ -1,3 +1,3 @@ fn\n a\n-b\n+B\n c\n";
const TWO = "@@ -10,2 +10,3 @@\n x\n+y\n z\n\\ No newline at end of file\n";

test("hunkKey reads old and new starts", () => {
  assert.equal(hunkKey("@@ -1,3 +1,4 @@ fn"), "1:1");
  assert.equal(hunkKey("  @@ -7 +9 @@"), "7:9");
  assert.equal(hunkKey("no hunk"), null);
});

test("filePatches and splitHunks split raw patches", () => {
  const other = "diff --git a/b b/b\n--- a/b\n+++ b/b\n@@ -1 +1 @@\n-1\n+2\n";
  assert.deepEqual(filePatches(FILE + ONE + other), [FILE + ONE, other]);
  const { header, hunks } = splitHunks(FILE + ONE + TWO);
  assert.equal(header, FILE);
  assert.deepEqual(hunks.map((hunk) => hunk.key), ["1:1", "10:10"]);
});

test("hunkPatch keeps the file header and one hunk", () => {
  assert.equal(hunkPatch(FILE + ONE + TWO, "10:10"), FILE + TWO);
  assert.equal(hunkPatch(FILE + ONE + TWO, "1:1"), FILE + ONE);
  assert.equal(hunkPatch(FILE + ONE, "2:2"), null);
});

test("canApplyHunks skips untracked, renamed, and binary files", () => {
  const patch = FILE + ONE;
  assert.equal(canApplyHunks({ patch, group: "unstaged", code: "M" }), true);
  assert.equal(canApplyHunks({ patch, group: "staged", code: "A" }), true);
  assert.equal(canApplyHunks({ patch, group: "unstaged", code: "A" }), false);
  assert.equal(canApplyHunks({ patch, group: "staged", code: "R", oldPath: "x" }), false);
  assert.equal(canApplyHunks({ patch: "diff --git a/p b/p\nBinary files a/p and b/p differ\n", group: "unstaged", code: "M" }), false);
});

test("hunk patches stage, unstage, and discard one hunk with git", () => {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "hunks-"));
  const git = (args, input) => execFileSync("git", args, { cwd: dir, input, encoding: "utf8" });
  const lines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
  git(["init", "-q"]);
  writeFileSync(join(dir, "f.txt"), `${lines.join("\n")}\n`);
  git(["add", "."]);
  git(["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"]);
  const edited = [...lines];
  edited[1] = "TOP";
  edited[18] = "BOTTOM";
  writeFileSync(join(dir, "f.txt"), `${edited.join("\n")}\n`);
  const apply = (patch, action) => git([...HUNK_COMMANDS[action], "--whitespace=nowarn", "-"], patch);

  const [first, second] = splitHunks(git(["diff"])).hunks.map((hunk) => hunk.key);
  apply(hunkPatch(git(["diff"]), first), "stage");
  assert.match(git(["diff", "--cached"]), /\+TOP/);
  assert.doesNotMatch(git(["diff", "--cached"]), /BOTTOM/);

  apply(hunkPatch(git(["diff", "--cached"]), first), "unstage");
  assert.equal(git(["diff", "--cached"]), "");

  apply(hunkPatch(git(["diff"]), second), "discard");
  const content = readFileSync(join(dir, "f.txt"), "utf8");
  assert.ok(content.includes("TOP") && !content.includes("BOTTOM"));
});
