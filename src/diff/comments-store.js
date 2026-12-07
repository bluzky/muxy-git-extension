import * as git from "@/core/git";
import { REVIEW_DIR, prReviewFile, readComments, reviewFile, serializeComments } from "@/diff/comments-model";

const IGNORE_PATH = `${REVIEW_DIR}/.gitignore`;

const message = (err) => (err instanceof Error ? err.message : String(err));
const missing = (err) => /no such file/i.test(message(err));

export async function reviewFileFor(target) {
  if (target.kind === "pr") return prReviewFile(target.number);
  if (target.kind !== "working") return "";
  return currentBranchFile();
}

async function currentBranchFile() {
  const branch = (await git.tryRun(["git", "symbolic-ref", "--quiet", "--short", "HEAD"])).trim();
  if (branch) return reviewFile(branch);
  const sha = (await git.tryRun(["git", "rev-parse", "--short=12", "HEAD"])).trim();
  return reviewFile(`detached-${sha || "unborn"}`);
}

async function write(path, text) {
  await git.run(["mkdir", "-p", path.slice(0, path.lastIndexOf("/"))]);
  const res = await git.exec(["tee", path], { stdin: text });
  if (res.exitCode !== 0) throw new Error((res.stderr || `Couldn't write ${path}`).trim());
}

async function ensureIgnored() {
  try {
    await git.run(["cat", IGNORE_PATH]);
  } catch (err) {
    if (!missing(err)) throw err;
    await write(IGNORE_PATH, "*\n");
  }
}

export async function readStore(path) {
  if (!path) return { comments: [], text: "" };
  let text;
  try {
    text = await git.run(["cat", path]);
  } catch (err) {
    return missing(err) ? { comments: [], text: "" } : { error: message(err) };
  }
  return { ...readComments(text), text };
}

export async function updateStore(path, change) {
  const current = await readStore(path);
  if (current.error) throw new Error(`${path} can't be read (${current.error}). Fix or delete it, then try again.`);
  const next = change(current.comments);
  const text = serializeComments(next);
  if (text === current.text || (!next.length && !current.text)) return next;
  await ensureIgnored();
  await write(path, text);
  return next;
}
