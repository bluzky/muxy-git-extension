import { test } from "node:test";
import assert from "node:assert/strict";
import { markPosted, mergeThreads, pendingPosts, reviewDrafts, reviewPayload } from "@/diff/github-review";
import { formatForAgent, prReviewFile, reviewFile } from "@/diff/comments-model";

const node = (id, login, body, at = "2026-12-01T00:00:00Z") => ({ databaseId: id, body, createdAt: at, url: `https://github.com/o/r/pull/7#discussion_r${id}`, author: { login } });

const thread = (overrides = {}) => ({
  id: "PRRT_1",
  isResolved: false,
  isOutdated: false,
  path: "lib/a.ex",
  line: 12,
  startLine: 10,
  originalLine: 12,
  originalStartLine: 10,
  diffSide: "RIGHT",
  comments: { nodes: [node(100, "reviewer", "Rename this."), node(101, "me-on-gh", "Why?")] },
  ...overrides,
});

const local = { id: "c1", group: "pr", path: "b.ex", side: "new", startLine: 3, endLine: 3, code: "x", body: "Mine", status: "open", replies: [], createdAt: "t" };

test("mergeThreads turns GitHub threads into comments next to local ones", () => {
  const [mine, remote] = mergeThreads([local], [thread()], (path, side, start, end) => `${path}:${side}:${start}-${end}`);
  assert.equal(mine, local);
  assert.deepEqual(remote, {
    id: "gh-100",
    group: "pr",
    path: "lib/a.ex",
    side: "new",
    startLine: 10,
    endLine: 12,
    code: "lib/a.ex:new:10-12",
    body: "Rename this.",
    author: "@reviewer",
    status: "open",
    replies: [{ author: "@me-on-gh", body: "Why?", createdAt: "2026-12-01T00:00:00Z", remoteId: 101 }],
    createdAt: "2026-12-01T00:00:00Z",
    remote: { threadId: "PRRT_1", commentId: 100, url: "https://github.com/o/r/pull/7#discussion_r100", resolved: false, outdated: false },
  });
});

test("mergeThreads keeps unposted replies and local status changes, and drops deleted threads", () => {
  const [first] = mergeThreads([], [thread()]);
  const edited = { ...first, status: "resolved", replies: [...first.replies, { author: "agent", body: "Renamed.", createdAt: "t2" }] };
  const [merged] = mergeThreads([edited], [thread({ comments: { nodes: [...thread().comments.nodes, node(102, "reviewer", "Thanks")] } })]);
  assert.equal(merged.status, "resolved");
  assert.deepEqual(
    merged.replies.map((reply) => reply.body),
    ["Why?", "Thanks", "Renamed."],
  );
  assert.deepEqual(mergeThreads([edited], []), []);
});

test("mergeThreads follows GitHub's resolved state when nothing changed locally", () => {
  const [first] = mergeThreads([], [thread()]);
  assert.equal(mergeThreads([first], [thread({ isResolved: true })])[0].status, "resolved");
  const wontFix = { ...first, status: "wont-fix" };
  assert.equal(mergeThreads([wontFix], [thread()])[0].status, "wont-fix");
});

test("mergeThreads reads left-side and outdated threads", () => {
  const [remote] = mergeThreads([], [thread({ diffSide: "LEFT", line: null, startLine: null, originalLine: 8, originalStartLine: null, isOutdated: true })]);
  assert.equal(remote.side, "old");
  assert.equal(remote.startLine, 8);
  assert.equal(remote.endLine, 8);
  assert.equal(remote.remote.outdated, true);
});

test("pendingPosts and markPosted track what still has to go to GitHub", () => {
  const [first] = mergeThreads([], [thread()]);
  const edited = { ...first, status: "resolved", replies: [...first.replies, { author: "agent", body: "Renamed.", createdAt: "t2" }] };
  const plan = pendingPosts([local, edited]);
  assert.deepEqual(plan, {
    replies: [{ id: "gh-100", index: 1, commentId: 100, body: "Renamed." }],
    statuses: [{ id: "gh-100", threadId: "PRRT_1", resolved: true }],
  });
  const done = markPosted([local, edited], { replies: [{ ...plan.replies[0], remoteId: 555 }], statuses: plan.statuses });
  assert.equal(done[0], local);
  assert.equal(done[1].replies[1].remoteId, 555);
  assert.equal(done[1].remote.resolved, true);
  assert.deepEqual(pendingPosts(done), { replies: [], statuses: [] });
});

test("reviewPayload sends open local comments as line and range comments", () => {
  const [remote] = mergeThreads([], [thread()]);
  const range = { ...local, id: "c2", side: "old", startLine: 4, endLine: 6, body: "Range" };
  const resolved = { ...local, id: "c3", status: "resolved" };
  assert.deepEqual(
    reviewDrafts([local, range, resolved, remote]).map((c) => c.id),
    ["c1", "c2"],
  );
  assert.deepEqual(reviewPayload([local, range, resolved, remote], "REQUEST_CHANGES", " Please fix. "), {
    event: "REQUEST_CHANGES",
    body: "Please fix.",
    comments: [
      { path: "b.ex", body: "Mine", line: 3, side: "RIGHT" },
      { path: "b.ex", body: "Range", line: 6, side: "LEFT", start_line: 4, start_side: "LEFT" },
    ],
  });
  assert.equal(reviewPayload([], "APPROVE").body, undefined);
});

test("review files are split into branch and PR folders", () => {
  assert.equal(reviewFile("feat/x"), ".muxy/review/branch/feat/x.json");
  assert.equal(prReviewFile("42"), ".muxy/review/pr/42.json");
});

test("formatForAgent names GitHub reviewers and outdated threads", () => {
  const [remote] = mergeThreads([], [thread({ isOutdated: true })], () => "code");
  const text = formatForAgent([remote], "/r/.muxy/review/pr/7.json");
  assert.match(text, /^1\. \[gh-100\] `lib\/a\.ex` lines 10–12 \(new, outdated\) from @reviewer on GitHub:$/m);
  assert.match(text, /^ {3}- @me-on-gh: Why\?$/m);
});
