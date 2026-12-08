import { processFile } from "@pierre/diffs";
import { hunkKey } from "@/diff/hunks";

export const EXPAND_STEP = 20;
const NONE = { fromStart: 0, fromEnd: 0 };

function hunkEnd(hunk) {
  return hunk.additionStart + hunk.additionCount - 1;
}

export function gapBefore(fileDiff, index, regions) {
  const hunk = fileDiff.hunks[index];
  if (!hunk) return 0;
  const region = regions?.get(index) ?? NONE;
  return Math.max(0, hunk.collapsedBefore - region.fromStart - region.fromEnd);
}

export function gapAfter(fileDiff, regions) {
  const last = fileDiff.hunks.at(-1);
  if (!last || fileDiff.isPartial) return null;
  const region = regions?.get(fileDiff.hunks.length) ?? NONE;
  return Math.max(0, fileDiff.additionLines.length - hunkEnd(last) - region.fromStart);
}

export function lastShownLine(fileDiff, regions) {
  const last = fileDiff.hunks.at(-1);
  if (!last) return 0;
  return hunkEnd(last) + (regions?.get(fileDiff.hunks.length)?.fromStart ?? 0);
}

export function grow(region = NONE, direction, remaining) {
  const count = direction === "all" ? remaining : Math.min(EXPAND_STEP, remaining);
  if (direction === "above") return { ...region, fromEnd: region.fromEnd + count };
  return { ...region, fromStart: region.fromStart + count };
}

export function hunkIndexOf(fileDiff, key) {
  return fileDiff.hunks.findIndex((hunk) => hunkKey(hunk.hunkSpecs) === key);
}

function sameHunks(a, b) {
  return a.hunks.length === b.hunks.length && a.hunks.every((hunk, i) => hunkKey(hunk.hunkSpecs) === hunkKey(b.hunks[i].hunkSpecs) && hunk.additionCount === b.hunks[i].additionCount && hunk.deletionCount === b.hunks[i].deletionCount);
}

const strip = (line) => String(line ?? "").replace(/\r?\n$/, "");

function sideMatches(lines, text, start, count, offset) {
  const file = text.split("\n");
  for (let i = 0; i < count; i += 1) if (strip(lines[offset + i]) !== strip(file[start - 1 + i])) return false;
  return true;
}

function matchesPatch(partial, oldText, newText) {
  return partial.hunks.every(
    (hunk) =>
      sideMatches(partial.additionLines, newText, hunk.additionStart, hunk.additionCount, hunk.additionLineIndex) &&
      sideMatches(partial.deletionLines, oldText, hunk.deletionStart, hunk.deletionCount, hunk.deletionLineIndex),
  );
}

export function combineFull(item, oldText, newText) {
  if (!item.patch || !matchesPatch(item.fileDiff, oldText, newText)) return null;
  try {
    const full = processFile(item.patch, {
      isGitDiff: true,
      oldFile: { name: item.oldPath ?? item.path, contents: oldText },
      newFile: { name: item.path, contents: newText },
    });
    if (!full || full.isPartial || !sameHunks(item.fileDiff, full)) return null;
    full.cacheKey = `${item.fileDiff.cacheKey}:full`;
    return full;
  } catch {
    return null;
  }
}
