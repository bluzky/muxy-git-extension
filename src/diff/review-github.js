import { alertError, ask, confirmAction, toast } from "@/shared/actions";
import * as api from "@/core/forge/gh-review";
import { markPosted, mergeThreads, pendingPosts, reviewDrafts, reviewPayload } from "@/diff/github-review";

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const EVENTS = [
  ["COMMENT", "Comment"],
  ["REQUEST_CHANGES", "Request Changes"],
  ["APPROVE", "Approve"],
];

export function pendingCount(review) {
  const { replies, statuses } = pendingPosts(review.comments);
  return replies.length + statuses.length;
}

export function draftCount(review) {
  return reviewDrafts(review.comments).length;
}

export async function syncThreads(review, number, codeFor) {
  let threads;
  try {
    threads = await api.reviewThreads(number);
  } catch (err) {
    toast(err instanceof Error ? err.message : String(err), "Couldn't load the GitHub review threads");
    return;
  }
  await review.save((comments) => mergeThreads(comments, threads, codeFor), { silent: true });
}

export async function postPending(review, number, codeFor, busy = (task) => task()) {
  const plan = pendingPosts(review.comments);
  const parts = [plan.replies.length ? count(plan.replies.length, "reply") : "", plan.statuses.length ? count(plan.statuses.length, "thread status change") : ""].filter(Boolean);
  if (!parts.length) return;
  const ok = await confirmAction({ title: "Post to GitHub?", message: `${parts.join(" and ")} will be posted to pull request #${number} from your GitHub account.`, confirmLabel: "Post" });
  if (!ok) return;
  const done = { replies: [], statuses: [] };
  let failure = null;
  await busy(async () => {
    try {
      for (const reply of plan.replies) done.replies.push({ ...reply, remoteId: (await api.replyToComment(number, reply.commentId, reply.body))?.id });
      for (const status of plan.statuses) {
        await api.setThreadResolved(status.threadId, status.resolved);
        done.statuses.push(status);
      }
    } catch (err) {
      failure = err;
    }
    await review.save((comments) => markPosted(comments, done));
    await syncThreads(review, number, codeFor);
  });
  if (failure) await alertError("Couldn't post everything to GitHub", failure);
}

export async function submitReview(review, number, event, codeFor, busy = (task) => task()) {
  const drafts = reviewDrafts(review.comments);
  const label = EVENTS.find(([key]) => key === event)?.[1] ?? "Comment";
  const message = drafts.length ? `${count(drafts.length, "comment")} will be posted to pull request #${number} as one review from your GitHub account.` : `Your review will be posted to pull request #${number} from your GitHub account.`;
  if ((await ask({ title: `Submit review: ${label}?`, message, buttons: ["Submit"] })) !== "Submit") return;
  const ids = new Set(drafts.map((comment) => comment.id));
  let failure = null;
  await busy(async () => {
    try {
      await api.submitReview(number, reviewPayload(review.comments, event));
    } catch (err) {
      failure = err;
      return;
    }
    await review.save((comments) => comments.filter((comment) => !ids.has(comment.id)));
    await syncThreads(review, number, codeFor);
  });
  if (failure) return void (await alertError("Couldn't submit the review", failure));
  toast(`Review submitted to #${number}`);
}
