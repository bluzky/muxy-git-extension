import { icon } from "@/shared/icons";
import { hunkKey } from "@/diff/hunks";
import { EXPAND_STEP, gapAfter, gapBefore, grow, hunkIndexOf, lastShownLine } from "@/diff/expand";
import { canExpand, loadFull } from "@/diff/full-files";

const TITLES = { above: "Show lines above", below: "Show lines below", all: "Show all hidden lines" };
const ICONS = { above: "arrowUp", below: "arrowDown", all: "expand" };

function expandButton(id, index, direction) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "hunk-expand-btn";
  button.title = TITLES[direction];
  button.setAttribute("aria-label", TITLES[direction]);
  Object.assign(button.dataset, { expandItem: id, expandIndex: String(index), expandDirection: direction });
  button.appendChild(icon(ICONS[direction], 12));
  return button;
}

function directionsFor(index, gap) {
  if (gap <= EXPAND_STEP) return ["all"];
  return index === 0 ? ["above"] : ["below", "above"];
}

export class Expander {
  constructor({ items, publish, onError }) {
    this.items = items;
    this.publish = publish;
    this.onError = onError;
    this.regions = new Map();
    this.instances = new Map();
    this.loading = new Set();
  }

  carryOver(previous, next) {
    const old = previous.get(next.id);
    if (old?.full && old.baseKey === next.baseKey) {
      next.fileDiff = old.fileDiff;
      next.full = true;
      return;
    }
    this.regions.delete(next.id);
  }

  forget(ids) {
    for (const id of [...this.regions.keys()]) if (!ids.has(id)) this.regions.delete(id);
  }

  track(node, instance, phase, id) {
    if (!id) return;
    if (phase === "unmount") return void this.instances.delete(id);
    this.instances.set(id, instance);
    queueMicrotask(() => this.apply(id));
  }

  apply(id) {
    const instance = this.instances.get(id);
    const renderer = instance?.hunksRenderer;
    const wanted = this.regions.get(id);
    if (!renderer || !wanted || this.items().get(id)?.fileDiff.isPartial) return;
    for (const [index, region] of wanted) {
      const current = renderer.getExpandedHunk(index);
      const start = region.fromStart - current.fromStart;
      const end = region.fromEnd - current.fromEnd;
      if (start > 0) instance.expandHunk(index, "up", start);
      if (end > 0) instance.expandHunk(index, "down", end);
    }
  }

  decorate(root, item) {
    for (const old of root.querySelectorAll(".hunk-expand")) old.remove();
    if (!item || !canExpand(item)) return;
    const regions = this.regions.get(item.id);
    const seen = new Set();
    for (const separator of root.querySelectorAll('[data-gutter] > [data-separator="metadata"]')) {
      const key = hunkKey(separator.textContent);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const index = hunkIndexOf(item.fileDiff, key);
      const gap = index < 0 ? 0 : gapBefore(item.fileDiff, index, regions);
      if (!gap) continue;
      const bar = document.createElement("div");
      bar.className = "hunk-expand";
      for (const direction of directionsFor(index, gap)) bar.appendChild(expandButton(item.id, index, direction));
      separator.appendChild(bar);
    }
  }

  annotations(item) {
    if (!canExpand(item) || item.code === "D") return [];
    const regions = this.regions.get(item.id);
    const remaining = gapAfter(item.fileDiff, regions);
    if (remaining === 0) return [];
    const line = lastShownLine(item.fileDiff, regions);
    const index = item.fileDiff.hunks.length;
    return [{ side: "additions", lineNumber: line, metadata: { key: `expand:${line}:${remaining ?? "?"}`, expander: { id: item.id, index, remaining } } }];
  }

  render(meta) {
    const { id, index, remaining } = meta.expander;
    const button = expandButton(id, index, remaining !== null && remaining <= EXPAND_STEP ? "all" : "below");
    button.className = "diff-expand-row";
    const count = remaining === null ? "" : remaining <= EXPAND_STEP ? ` (${remaining})` : ` (${EXPAND_STEP} of ${remaining})`;
    button.append(` Show more lines${count}`);
    return button;
  }

  async expand(id, index, direction) {
    const item = this.items().get(id);
    if (!item || this.loading.has(id)) return;
    if (item.fileDiff.isPartial) {
      this.loading.add(id);
      const full = await loadFull(item).catch(() => null);
      this.loading.delete(id);
      if (this.items().get(id) !== item) return;
      if (!full) return this.onError?.(item);
      item.fileDiff = full;
      item.full = true;
    }
    const regions = this.regions.get(id) ?? new Map();
    const last = index === item.fileDiff.hunks.length;
    const remaining = last ? gapAfter(item.fileDiff, regions) : gapBefore(item.fileDiff, index, regions);
    if (remaining) regions.set(index, grow(regions.get(index), last && direction === "above" ? "below" : direction, remaining));
    this.regions.set(id, regions);
    this.publish();
    this.apply(id);
  }
}
