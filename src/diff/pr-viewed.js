import { alertError, toast } from "@/shared/actions";
import { cls, h } from "@/shared/dom";
import { icon } from "@/shared/icons";
import * as api from "@/core/forge/gh-review";
import { UNVIEWED, VIEWED, viewedIds, viewedProgress } from "@/diff/viewed";

export class PrViewed {
  constructor({ onChange }) {
    this.onChange = onChange;
    this.number = null;
    this.id = "";
    this.states = {};
    this.collapsedOnce = new Set();
    this.seq = 0;
  }

  get active() {
    return Boolean(this.number && this.id);
  }

  stateOf(item) {
    return this.active ? this.states[item.path] ?? UNVIEWED : null;
  }

  progress(items) {
    return this.active ? viewedProgress(items, this.states) : null;
  }

  async load(number, items) {
    const seq = ++this.seq;
    if (number !== this.number) {
      this.number = number;
      this.id = "";
      this.states = {};
      this.collapsedOnce = new Set();
    }
    if (!number) return void this.onChange();
    try {
      const { id, states } = await api.viewedFiles(number);
      if (seq !== this.seq) return [];
      this.id = id;
      this.states = states;
    } catch (err) {
      if (seq === this.seq) toast(err instanceof Error ? err.message : String(err), "Couldn't load which files you've viewed");
      return [];
    }
    const ids = viewedIds(items, this.states, this.collapsedOnce);
    for (const id of ids) this.collapsedOnce.add(id);
    this.onChange();
    return ids;
  }

  async toggle(item) {
    if (!this.active) return;
    const before = this.states[item.path] ?? UNVIEWED;
    const viewed = before !== VIEWED;
    this.states = { ...this.states, [item.path]: viewed ? VIEWED : UNVIEWED };
    this.onChange();
    try {
      await api.setFileViewed(this.id, item.path, viewed);
    } catch (err) {
      this.states = { ...this.states, [item.path]: before };
      this.onChange();
      await alertError(viewed ? "Couldn't mark the file as viewed" : "Couldn't unmark the file", err);
    }
  }
}

export function viewedCheckbox(item, state) {
  if (!state) return null;
  const on = state === VIEWED;
  const changed = state === "DISMISSED";
  const title = on ? "Viewed on GitHub. Click to unmark." : changed ? "Changed since you viewed it. Click to mark as viewed again." : "Mark as viewed on GitHub";
  return h(
    "button",
    { type: "button", class: cls("dh-viewed", on && "dh-viewed-on", changed && "dh-viewed-changed"), title, "aria-pressed": on ? "true" : "false", dataset: { diffAction: "viewed", itemId: item.id } },
    h("span", { class: "dh-check" }, on ? icon("check", 10) : null),
    changed ? "Changed since viewed" : "Viewed",
  );
}
