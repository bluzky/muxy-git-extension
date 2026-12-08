const ALL = "diff-find";
const CURRENT = "diff-find-current";

function lineElement(root, { side, lineNumber }) {
  const candidates = [...root.querySelectorAll(`[data-content] > [data-line="${lineNumber}"]`)].filter((node) =>
    side === "deletions" ? node.dataset.lineType === "change-deletion" : node.dataset.lineType !== "change-deletion",
  );
  return candidates.find((node) => node.closest(`[data-${side}]`)) ?? candidates[0] ?? null;
}

function twinElement(root, { twin }) {
  if (twin === null || twin === undefined) return null;
  return root.querySelector(`[data-deletions] [data-content] > [data-line="${twin}"][data-line-type="context"]`);
}

function textRange(element, start, length) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = offset + node.data.length;
    if (!started && start < end) {
      range.setStart(node, start - offset);
      started = true;
    }
    if (started && start + length <= end) {
      range.setEnd(node, start + length - offset);
      return range;
    }
    offset = end;
  }
  return null;
}

export class FindHighlighter {
  constructor() {
    this.supported = typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight === "function";
    this.byItem = new Map();
    this.current = null;
    this.nodes = new Map();
  }

  setMatches(matches, current) {
    this.byItem = new Map();
    for (const match of matches) {
      const list = this.byItem.get(match.id);
      if (list) list.push(match);
      else this.byItem.set(match.id, [match]);
    }
    this.current = current ?? null;
    this.paint();
  }

  track(node, id) {
    if (id) this.nodes.set(node, id);
    else this.nodes.delete(node);
  }

  paint() {
    if (!this.supported) return;
    const all = [];
    const current = [];
    for (const [node, id] of this.nodes) {
      const root = node.shadowRoot;
      if (!root || !node.isConnected) continue;
      for (const match of this.byItem.get(id) ?? []) {
        const ranges = [lineElement(root, match), twinElement(root, match)]
          .map((element) => element && textRange(element, match.column, match.length))
          .filter(Boolean);
        if (match === this.current) current.push(...ranges);
        else all.push(...ranges);
      }
    }
    CSS.highlights.set(ALL, new Highlight(...all));
    if (current.length) CSS.highlights.set(CURRENT, new Highlight(...current));
    else CSS.highlights.delete(CURRENT);
  }
}
