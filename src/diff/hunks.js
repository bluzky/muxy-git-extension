const FILE_START = /^diff --git /gm;
const HUNK_START = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function filePatches(patch) {
  const text = String(patch ?? "");
  const starts = [...text.matchAll(FILE_START)].map((match) => match.index);
  return starts.map((start, i) => text.slice(start, starts[i + 1] ?? text.length));
}

export function hunkKey(specs) {
  const match = HUNK_START.exec(String(specs ?? "").trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

export function splitHunks(filePatch) {
  const lines = String(filePatch ?? "").split(/(?<=\n)/);
  const first = lines.findIndex((line) => HUNK_START.test(line));
  if (first < 0) return { header: lines.join(""), hunks: [] };
  const hunks = [];
  for (const line of lines.slice(first)) {
    if (HUNK_START.test(line)) hunks.push({ key: hunkKey(line), text: line });
    else hunks[hunks.length - 1].text += line;
  }
  return { header: lines.slice(0, first).join(""), hunks };
}

export function hunkPatch(filePatch, key) {
  const { header, hunks } = splitHunks(filePatch);
  const hunk = hunks.find((entry) => entry.key === key);
  if (!hunk) return null;
  const body = hunk.text.endsWith("\n") ? hunk.text : `${hunk.text}\n`;
  return header + body;
}

export function canApplyHunks(item) {
  if (!item?.patch || item.oldPath) return false;
  if (item.group === "unstaged" && item.code === "A") return false;
  return /^--- /m.test(item.patch);
}

export const HUNK_COMMANDS = {
  stage: ["apply", "--cached"],
  unstage: ["apply", "--cached", "--reverse"],
  discard: ["apply", "--reverse"],
};
