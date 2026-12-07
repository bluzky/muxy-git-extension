const sideOf = (diffSide) => (diffSide === "LEFT" ? "old" : "new");
const githubSide = (side) => (side === "old" ? "LEFT" : "RIGHT");
const login = (node) => `@${node?.author?.login ?? "ghost"}`;
const wantsResolved = (comment) => comment.status === "resolved";

function statusFor(thread, previous) {
  if (previous && wantsResolved(previous) !== previous.remote.resolved) return previous.status;
  if (thread.isResolved) return "resolved";
  return previous?.status === "wont-fix" ? "wont-fix" : "open";
}

function threadComment(thread, previous, codeFor) {
  const [first, ...rest] = thread.comments.nodes;
  const side = sideOf(thread.diffSide);
  const endLine = thread.line ?? thread.originalLine;
  const startLine = thread.startLine ?? thread.originalStartLine ?? endLine;
  const posted = rest.map((node) => ({ author: login(node), body: node.body, createdAt: node.createdAt, remoteId: node.databaseId }));
  const unposted = (previous?.replies ?? []).filter((reply) => !reply.remoteId);
  return {
    id: previous?.id ?? `gh-${first.databaseId}`,
    group: "pr",
    path: thread.path,
    side,
    startLine,
    endLine,
    code: previous?.code || codeFor(thread.path, side, startLine, endLine),
    body: first.body,
    author: login(first),
    status: statusFor(thread, previous),
    replies: [...posted, ...unposted],
    createdAt: first.createdAt,
    remote: { threadId: thread.id, commentId: first.databaseId, url: first.url, resolved: thread.isResolved, outdated: thread.isOutdated },
  };
}

export function mergeThreads(comments, threads, codeFor = () => "") {
  const previous = new Map(comments.filter((comment) => comment.remote).map((comment) => [comment.remote.threadId, comment]));
  const remote = threads.filter((thread) => thread.comments?.nodes?.length && Number.isFinite(thread.line ?? thread.originalLine)).map((thread) => threadComment(thread, previous.get(thread.id), codeFor));
  return [...comments.filter((comment) => !comment.remote), ...remote];
}

export function pendingPosts(comments) {
  const replies = [];
  const statuses = [];
  for (const comment of comments) {
    if (!comment.remote) continue;
    comment.replies.forEach((reply, index) => {
      if (!reply.remoteId) replies.push({ id: comment.id, index, commentId: comment.remote.commentId, body: reply.body });
    });
    if (wantsResolved(comment) !== comment.remote.resolved) statuses.push({ id: comment.id, threadId: comment.remote.threadId, resolved: wantsResolved(comment) });
  }
  return { replies, statuses };
}

export function markPosted(comments, { replies = [], statuses = [] }) {
  return comments.map((comment) => {
    const posted = replies.filter((entry) => entry.id === comment.id);
    const status = statuses.find((entry) => entry.id === comment.id);
    if (!posted.length && !status) return comment;
    const next = { ...comment };
    if (posted.length)
      next.replies = comment.replies.map((reply, index) => {
        const hit = posted.find((entry) => entry.index === index);
        return hit ? { ...reply, remoteId: hit.remoteId } : reply;
      });
    if (status) next.remote = { ...comment.remote, resolved: status.resolved };
    return next;
  });
}

export function reviewDrafts(comments) {
  return comments.filter((comment) => !comment.remote && comment.status === "open");
}

export function reviewPayload(comments, event, body = "") {
  const payload = {
    event,
    comments: reviewDrafts(comments).map((comment) => ({
      path: comment.path,
      body: comment.body,
      line: comment.endLine,
      side: githubSide(comment.side),
      ...(comment.startLine < comment.endLine ? { start_line: comment.startLine, start_side: githubSide(comment.side) } : {}),
    })),
  };
  if (body.trim()) payload.body = body.trim();
  return payload;
}
