export const REVIEW_DIR = ".muxy/review";

export function reviewFile(branch) {
  const name = String(branch || "")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
  return `${REVIEW_DIR}/branch/${name || "unknown"}.json`;
}

export function prReviewFile(number) {
  return `${REVIEW_DIR}/pr/${Number(number)}.json`;
}

export function isReviewFile(path) {
  const value = String(path ?? "");
  return value.includes(`/${REVIEW_DIR}/`) && value.endsWith(".json");
}

const SIDES = { additions: "new", deletions: "old" };
const DIFF_SIDES = { new: "additions", old: "deletions" };

export function selectionRange(range) {
  const side = range.endSide ?? range.side ?? "additions";
  if ((range.side ?? side) !== side) return { side, startLine: range.end, endLine: range.end };
  return { side, startLine: Math.min(range.start, range.end), endLine: Math.max(range.start, range.end) };
}

function lineIndex(fileDiff, side, lineNumber) {
  if (!fileDiff.isPartial) return lineNumber - 1;
  const old = side === "deletions";
  for (const hunk of fileDiff.hunks) {
    const start = old ? hunk.deletionStart : hunk.additionStart;
    const count = old ? hunk.deletionCount : hunk.additionCount;
    if (lineNumber >= start && lineNumber < start + count) return (old ? hunk.deletionLineIndex : hunk.additionLineIndex) + lineNumber - start;
  }
  return -1;
}

export function codeAt(fileDiff, side, startLine, endLine) {
  const lines = side === "deletions" ? fileDiff.deletionLines : fileDiff.additionLines;
  const out = [];
  for (let line = startLine; line <= endLine; line++) {
    const text = lines[lineIndex(fileDiff, side, line)];
    if (text !== undefined) out.push(text.replace(/\r?\n$/, ""));
  }
  return out.join("\n");
}

export const STATUSES = ["open", "resolved", "wont-fix"];

export function createComment({ id, group, path, side, startLine, endLine, code, body, now }) {
  return { id, group, path, side: SIDES[side] ?? side, startLine, endLine, code, body: body.trim(), status: "open", replies: [], createdAt: now };
}

export function createReply(body, now, author = "me") {
  return { author, body: body.trim(), createdAt: now };
}

export const addComment = (comments, comment) => [...comments, comment];
export const removeComment = (comments, id) => comments.filter((comment) => comment.id !== id);
export const updateComment = (comments, id, patch) => comments.map((comment) => (comment.id === id ? { ...comment, ...patch } : comment));
export const addReply = (comments, id, reply) => comments.map((comment) => (comment.id === id ? { ...comment, replies: [...comment.replies, reply] } : comment));
export const isOpen = (comment) => comment.status === "open";

export function diffSide(comment) {
  return DIFF_SIDES[comment.side] ?? "additions";
}

function normalize(comment) {
  const replies = Array.isArray(comment.replies) ? comment.replies.filter((reply) => typeof reply?.body === "string") : [];
  return { ...comment, status: STATUSES.includes(comment.status) ? comment.status : "open", replies };
}

export function readComments(text) {
  if (!text.trim()) return { comments: [] };
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  if (!Array.isArray(data?.comments)) return { error: 'there is no "comments" list' };
  return { comments: data.comments.filter((comment) => comment?.id && comment.path && Number.isFinite(comment.endLine)).map(normalize) };
}

export function serializeComments(comments) {
  return `${JSON.stringify({ version: 1, comments }, null, 2)}\n`;
}

export function lineLabel({ startLine, endLine }) {
  return startLine === endLine ? `line ${endLine}` : `lines ${startLine}–${endLine}`;
}

export function commentsFor(comments, item) {
  return comments.filter((comment) => comment.path === item.path && comment.group === item.group);
}

function fence(code) {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(longest + 1);
}

function indent(text) {
  return text
    .split("\n")
    .map((line) => (line ? `   ${line}` : ""))
    .join("\n");
}

function language(path) {
  const name = path.split("/").pop() ?? "";
  return name.includes(".") ? name.split(".").pop() : "";
}

export function authorName(author) {
  if (author === "me") return "You";
  if (String(author).startsWith("@")) return author;
  const name = String(author || "agent");
  return name[0].toUpperCase() + name.slice(1);
}

function formatReply(reply) {
  const [first, ...rest] = reply.body.split("\n");
  return [`- ${authorName(reply.author)}: ${first}`, ...rest.map((line) => (line ? `  ${line}` : ""))].join("\n");
}

function formatOne(comment, index) {
  const by = comment.author ? ` from ${authorName(comment.author)} on GitHub` : "";
  const outdated = comment.remote?.outdated ? ", outdated" : "";
  const where = `${index + 1}. [${comment.id}] \`${comment.path}\` ${lineLabel(comment)} (${comment.side === "old" ? "old, removed side" : "new"}${outdated})${by}:`;
  const parts = [where];
  if (comment.code) {
    const marks = fence(comment.code);
    parts.push(indent(`${marks}${language(comment.path)}\n${comment.code}\n${marks}`));
  }
  parts.push(indent(comment.body));
  if (comment.replies.length) parts.push(indent(`Thread so far:\n${comment.replies.map(formatReply).join("\n")}`));
  return parts.join("\n");
}

function replyInstructions(filePath) {
  return [
    `When you have handled a comment, reply to it in ${filePath}:`,
    'append {"author": "agent", "body": "<what you changed, or why not>", "createdAt": "<ISO 8601 time>"}',
    'to that comment\'s "replies" (find it by its [id]), then set its "status" to "resolved",',
    'or to "wont-fix" if you decided not to change it. Keep the file valid JSON and leave every other field as it is.',
  ].join("\n");
}

export function formatForAgent(comments, filePath) {
  const open = comments.filter(isOpen).sort((a, b) => a.path.localeCompare(b.path) || a.startLine - b.startLine);
  return `Please address these review comments on my code changes:\n\n${open.map(formatOne).join("\n\n")}\n\n${replyInstructions(filePath)}\n`;
}
