import { alertError, confirmAction, copyText } from "@/shared/actions";
import { addComment, addReply, codeAt, commentsFor, createComment, createReply, diffSide, formatForAgent, isOpen, removeComment, selectionRange, updateComment } from "@/diff/comments-model";
import { readStore, reviewFileFor, updateStore } from "@/diff/comments-store";
import { commentCard, commentEditor } from "@/diff/comment-card";

const plural = (count) => `${count} comment${count === 1 ? "" : "s"}`;
const NO_TARGET = { kind: "none" };

export class ReviewComments {
  constructor({ onChange, onOpenUrl }) {
    this.onChange = onChange;
    this.onOpenUrl = onOpenUrl;
    this.comments = [];
    this.error = null;
    this.root = "";
    this.target = NO_TARGET;
    this.file = "";
    this.queue = Promise.resolve();
    this.draft = null;
    this.replying = null;
    this.replyDraft = "";
    this.expanded = new Set();
    this.meta = new Map();
    this.seq = 0;
  }

  get enabled() {
    return this.target.kind !== "none";
  }

  get openCount() {
    return this.comments.filter(isOpen).length;
  }

  get filePath() {
    return this.root ? `${this.root}/${this.file}` : this.file;
  }

  countFor(item) {
    return commentsFor(this.comments, item).filter(isOpen).length;
  }

  enqueue(task) {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  load({ root = this.root, target = this.target } = {}) {
    this.root = root;
    this.target = target;
    return this.enqueue(async () => {
      const file = await reviewFileFor(target);
      const result = await readStore(file);
      if (file !== this.file) {
        this.file = file;
        this.draft = null;
        this.replying = null;
        this.expanded.clear();
      }
      this.error = result.error ?? null;
      if (!result.error) this.comments = result.comments;
      this.onChange();
    });
  }

  metaFor(comment) {
    const state = `${comment.id === this.replying ? "r" : ""}${this.expanded.has(comment.id) ? "x" : ""}`;
    const remote = comment.replies.filter((reply) => reply.remoteId).length;
    const key = `${comment.id}:${comment.updatedAt ?? comment.createdAt}:${comment.status}:${comment.replies.length}:${remote}:${comment.remote?.resolved ?? ""}:${state}`;
    let meta = this.meta.get(key);
    if (!meta) {
      meta = { key, comment };
      this.meta.set(key, meta);
    }
    return meta;
  }

  annotationsFor(item) {
    const annotations = commentsFor(this.comments, item)
      .filter((comment) => comment.id !== this.draft?.editing?.id)
      .map((comment) => ({ side: diffSide(comment), lineNumber: comment.endLine, metadata: this.metaFor(comment) }));
    if (this.draft?.itemId === item.id) annotations.push({ side: this.draft.side, lineNumber: this.draft.endLine, metadata: this.draft });
    return annotations;
  }

  render(annotation) {
    const meta = annotation.metadata;
    if (meta === this.draft) return commentEditor(meta, { onSave: (body) => void this.saveDraft(body), onCancel: () => this.setDraft(null) });
    const comment = meta?.comment;
    if (!comment) return undefined;
    return commentCard(comment, {
      replying: this.replying === comment.id,
      expanded: this.expanded.has(comment.id),
      replyDraft: this.replyDraft,
      onToggle: () => this.toggle(comment.id),
      onEdit: () => this.edit(comment),
      onDelete: () => void this.save((comments) => removeComment(comments, comment.id)),
      onOpen: () => this.onOpenUrl(comment.remote?.url),
      onReply: () => this.startReply(comment.id),
      onReplyInput: (value) => {
        this.replyDraft = value;
      },
      onReplyCancel: () => this.startReply(null),
      onReplySubmit: (body) => void this.reply(comment.id, body),
      onResolve: () => void this.setStatus(comment.id, "resolved"),
      onReopen: () => void this.setStatus(comment.id, "open"),
    });
  }

  setDraft(draft) {
    this.draft = draft;
    this.onChange();
  }

  start(range, item) {
    if (item && this.enabled) this.setDraft({ key: `draft:${++this.seq}`, itemId: item.id, item, ...selectionRange(range), body: "" });
  }

  edit(comment) {
    const itemId = `${comment.group}:${comment.path}`;
    this.setDraft({ key: `draft:${++this.seq}`, itemId, side: diffSide(comment), startLine: comment.startLine, endLine: comment.endLine, body: comment.body, editing: comment });
  }

  startReply(id) {
    this.replying = id;
    this.replyDraft = "";
    this.onChange();
  }

  toggle(id) {
    if (!this.expanded.delete(id)) this.expanded.add(id);
    this.onChange();
  }

  saveDraft(body) {
    const draft = this.draft;
    if (!draft) return undefined;
    const now = new Date().toISOString();
    this.draft = null;
    if (draft.editing) return this.save((comments) => updateComment(comments, draft.editing.id, { body: body.trim(), updatedAt: now }));
    const { item, side, startLine, endLine } = draft;
    const comment = createComment({ id: `c${Date.now().toString(36)}${this.seq}`, group: item.group, path: item.path, side, startLine, endLine, code: codeAt(item.fileDiff, side, startLine, endLine), body, now });
    return this.save((comments) => addComment(comments, comment));
  }

  reply(id, body) {
    this.replying = null;
    this.replyDraft = "";
    const entry = createReply(body, new Date().toISOString());
    return this.save((comments) => updateComment(addReply(comments, id, entry), id, { status: "open" }));
  }

  setStatus(id, status) {
    this.expanded.delete(id);
    return this.save((comments) => updateComment(comments, id, { status }));
  }

  async clear() {
    if (!this.comments.length) return;
    const ok = await confirmAction({ title: "Delete all comments?", message: `${plural(this.comments.length)} and their replies will be deleted from this list. Nothing is deleted on GitHub.`, confirmLabel: "Delete All", critical: true });
    if (!ok) return;
    this.draft = null;
    await this.save(() => []);
  }

  copy() {
    const count = this.openCount;
    if (count) void copyText(formatForAgent(this.comments, this.filePath), `Copied ${plural(count)}`);
  }

  async save(change, { silent = false } = {}) {
    const file = this.file;
    if (!file) return false;
    this.comments = change(this.comments);
    this.onChange();
    try {
      const saved = await this.enqueue(() => updateStore(file, change));
      if (file === this.file) {
        this.comments = saved;
        this.error = null;
        this.onChange();
      }
      return true;
    } catch (err) {
      if (!silent) await alertError("Couldn't save the comments", err);
      await this.load();
      return false;
    }
  }
}
