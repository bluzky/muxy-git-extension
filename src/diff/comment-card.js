import { h } from "@/shared/dom";
import { icon } from "@/shared/icons";
import { absoluteTime, relativeTime } from "@/shared/time";
import { markdown } from "@/shared/markdown";
import { authorName, lineLabel } from "@/diff/comments-model";

const STATUS_LABELS = { resolved: "Resolved", "wont-fix": "Won't fix" };

function body(text) {
  const node = markdown(text);
  node.classList.add("review-comment-body");
  return node;
}

function excerpt(text) {
  const line = markdown(text).textContent.trim().split("\n").find((part) => part.trim());
  return line?.trim() ?? "";
}

function label(range) {
  const text = lineLabel(range);
  return text[0].toUpperCase() + text.slice(1);
}

function iconButton(name, title, onClick) {
  return h("button", { type: "button", class: "icon-btn icon-btn-sm", title, "aria-label": title, onclick: onClick }, icon(name, 12));
}

function textBox({ value = "", placeholder, submitLabel, onInput, onSave, onCancel }) {
  const input = h("textarea", { class: "field review-input", rows: "2", placeholder, "aria-label": placeholder });
  input.value = value;
  const submit = () => {
    if (input.value.trim()) onSave(input.value);
  };
  const save = h("button", { type: "button", class: "btn btn-primary", disabled: !value.trim(), onclick: submit }, submitLabel);
  input.addEventListener("input", () => {
    save.disabled = !input.value.trim();
    onInput?.(input.value);
  });
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  });
  requestAnimationFrame(() => input.focus({ preventScroll: true }));
  return [
    input,
    h("div", { class: "review-actions" }, h("span", { class: "review-hint" }, "⌘↩ to send"), h("span", { class: "spacer" }), h("button", { type: "button", class: "btn", onclick: onCancel }, "Cancel"), save),
  ];
}

const notPosted = () => h("span", { class: "review-pending", title: "Not posted to GitHub yet" }, "Not posted");

function replyKind(author) {
  if (author === "me") return "me";
  return String(author).startsWith("@") ? "github" : "agent";
}

function reply(entry, remote) {
  return h(
    "div",
    { class: `review-reply review-reply-${replyKind(entry.author)}` },
    h(
      "div",
      { class: "review-reply-head" },
      h("span", { class: "review-author" }, authorName(entry.author)),
      h("span", { class: "review-time", title: absoluteTime(entry.createdAt) }, relativeTime(entry.createdAt)),
      remote && !entry.remoteId ? notPosted() : null,
    ),
    body(entry.body),
  );
}

export function commentCard(comment, { replying, expanded, replyDraft, ...on }) {
  const closed = comment.status !== "open";
  const folded = closed && !expanded;
  const remote = comment.remote;
  const statusPending = remote && (comment.status === "resolved") !== remote.resolved;
  const head = h(
    "div",
    { class: "review-comment-head", onclick: closed ? on.onToggle : null },
    closed ? icon(expanded ? "chevronDown" : "chevronRight", 12) : icon(remote ? "pr" : "comment", 12),
    comment.author ? h("span", { class: "review-author" }, authorName(comment.author)) : null,
    h("span", { class: "review-comment-lines" }, label(comment)),
    remote?.outdated ? h("span", { class: "review-status review-status-wont-fix" }, "Outdated") : null,
    closed ? h("span", { class: `review-status review-status-${comment.status}` }, STATUS_LABELS[comment.status]) : null,
    statusPending ? notPosted() : null,
    comment.replies.length ? h("span", { class: "review-time" }, `${comment.replies.length} repl${comment.replies.length === 1 ? "y" : "ies"}`) : null,
    folded ? h("span", { class: "review-excerpt" }, excerpt(comment.body)) : h("span", { class: "spacer" }),
    !folded && remote?.url ? iconButton("external", "Open on GitHub", on.onOpen) : null,
    folded || remote ? null : iconButton("edit", "Edit Comment", on.onEdit),
    folded || remote ? null : iconButton("trash", "Delete Comment", on.onDelete),
  );
  if (folded) return h("div", { class: "review-comment review-comment-closed" }, head);
  const footer = replying
    ? h("div", { class: "review-reply-box" }, ...textBox({ value: replyDraft, placeholder: "Reply…", submitLabel: "Reply", onInput: on.onReplyInput, onSave: on.onReplySubmit, onCancel: on.onReplyCancel }))
    : h(
        "div",
        { class: "review-actions" },
        h("button", { type: "button", class: "btn", onclick: on.onReply }, "Reply"),
        h("span", { class: "spacer" }),
        closed
          ? h("button", { type: "button", class: "btn", onclick: on.onReopen }, "Reopen")
          : h("button", { type: "button", class: "btn", onclick: on.onResolve }, icon("check", 12), "Resolve"),
      );
  return h(
    "div",
    { class: cardClass(comment) },
    head,
    body(comment.body),
    comment.replies.length ? h("div", { class: "review-thread" }, comment.replies.map((entry) => reply(entry, remote))) : null,
    footer,
  );
}

function cardClass(comment) {
  return comment.status === "open" ? "review-comment" : "review-comment review-comment-closed";
}

export function commentEditor(draft, { onSave, onCancel }) {
  return h(
    "div",
    { class: "review-comment review-comment-editing" },
    h("div", { class: "review-comment-head" }, icon("comment", 12), h("span", { class: "review-comment-lines" }, label(draft))),
    ...textBox({
      value: draft.body,
      placeholder: "Leave a comment for the agent…",
      submitLabel: draft.editing ? "Save" : "Comment",
      onInput: (value) => {
        draft.body = value;
      },
      onSave,
      onCancel,
    }),
  );
}
