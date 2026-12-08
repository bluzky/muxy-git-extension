import * as git from "@/core/git";
import { combineFull } from "@/diff/expand";

export const WORKTREE = "worktree";
export const INDEX = "index";
const MAX_BYTES = 2 * 1024 * 1024;

async function readAt(rev, path) {
  if (!rev || !path) return "";
  const argv = rev === WORKTREE ? ["cat", "--", path] : ["git", "show", `${rev === INDEX ? "" : rev}:${path}`];
  const res = await git.exec(argv);
  if (res.exitCode !== 0 || res.truncated || res.stdout.length > MAX_BYTES) throw new Error(`Couldn't read ${path}`);
  return res.stdout;
}

export function canExpand(item) {
  return Boolean(item?.revs && item.patch && item.fileDiff.hunks.length);
}

export async function loadFull(item) {
  if (!canExpand(item)) return null;
  const [oldText, newText] = await Promise.all([
    item.code === "A" ? "" : readAt(item.revs.old, item.oldPath ?? item.path),
    item.code === "D" ? "" : readAt(item.revs.new, item.path),
  ]);
  return combineFull(item, oldText, newText);
}
