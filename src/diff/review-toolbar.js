import { fill, h, setText, toggle } from "@/shared/dom";
import { icon } from "@/shared/icons";
import { openMenuBelow } from "@/shared/menu";
import { EVENTS, draftCount, pendingCount, postPending, submitReview, syncThreads } from "@/diff/review-github";

const BUSY_LABELS = { post: "Posting…", submit: "Submitting…" };

function button(iconName, onClick, title = "") {
  const slot = h("span", { class: "review-btn-icon" }, icon(iconName, 12));
  const label = h("span", {});
  const el = h("button", { type: "button", class: "btn review-btn", title, onclick: onClick }, slot, label);
  return { el, slot, label, iconName };
}

function show(control, text, busy) {
  const mode = busy ? "busy" : "idle";
  if (control.mode !== mode) fill(control.slot, busy ? icon("loader", 12, "spin") : icon(control.iconName, 12));
  control.mode = mode;
  setText(control.label, busy ? BUSY_LABELS[busy] : text);
}

export class ReviewToolbar {
  constructor(review, { codeFor }) {
    this.review = review;
    this.codeFor = codeFor;
    this.pr = null;
    this.busyWith = null;
    this.warning = h("span", { class: "review-warning", hidden: true }, icon("warning", 12), "Comments file unreadable");
    this.post = button("cloudUp", () => void postPending(review, this.pr, codeFor, (task) => this.busy("post", task)), "Post replies and resolved threads to GitHub");
    this.submit = button("pr", () => this.openSubmit());
    this.submit.el.append(h("span", { class: "review-btn-chevron" }, icon("chevronDown", 10)));
    this.copy = button("copy", () => review.copy());
    this.clear = h("button", { type: "button", class: "icon-btn", title: "Delete All Comments", "aria-label": "Delete All Comments", onclick: () => void review.clear() }, icon("trash", 14));
    this.el = h("span", { class: "review-tools", hidden: true }, this.warning, this.post.el, this.submit.el, this.copy.el, this.clear, h("span", { class: "topbar-divider" }));
  }

  setPr(number) {
    this.pr = number || null;
  }

  refresh() {
    if (this.pr) void syncThreads(this.review, this.pr, this.codeFor);
  }

  async busy(kind, task) {
    this.busyWith = kind;
    this.sync();
    try {
      await task();
    } finally {
      this.busyWith = null;
      this.sync();
    }
  }

  openSubmit() {
    if (this.busyWith) return;
    const drafts = draftCount(this.review);
    openMenuBelow(
      this.submit.el,
      EVENTS.map(([event, label]) => ({
        label: event === "APPROVE" || !drafts ? label : `${label} (${drafts})`,
        disabled: event !== "APPROVE" && !drafts,
        run: () => void submitReview(this.review, this.pr, event, this.codeFor, (task) => this.busy("submit", task)),
      })),
      "end",
    );
  }

  sync() {
    const { comments, error, openCount, enabled, filePath } = this.review;
    const busy = this.busyWith;
    toggle(this.el, !enabled || (!comments.length && !error && !this.pr));
    toggle(this.warning, !error);
    this.warning.title = error ? `${filePath} can't be read: ${error}. Fix or delete it.` : "";
    show(this.copy, `Copy for AI (${openCount})`, null);
    this.copy.el.title = `Copy open comments, with reply instructions, for an AI agent. Saved in ${filePath}`;
    this.copy.el.disabled = !openCount;
    toggle(this.clear, !comments.length);
    this.clear.disabled = Boolean(busy);
    const pending = this.pr ? pendingCount(this.review) : 0;
    toggle(this.post.el, !pending && busy !== "post");
    show(this.post, `Post to GitHub (${pending})`, busy === "post" && busy);
    this.post.el.disabled = Boolean(busy);
    toggle(this.submit.el, !this.pr);
    show(this.submit, "Submit Review", busy === "submit" && busy);
    this.submit.el.disabled = Boolean(busy);
    this.el.setAttribute("aria-busy", busy ? "true" : "false");
  }
}
