import { CodeView, getFiletypeFromFileName, parsePatchFiles, preloadHighlighter } from "@pierre/diffs";
import { getOrCreateWorkerPoolSingleton } from "@pierre/diffs/worker";
import { DIFF_THEME, HEADER_CSS, HUNK_CSS, TINT_CSS } from "@/diff/theme";
import { filePatches, hunkKey, splitHunks } from "@/diff/hunks";

const STATUS = { new: "A", deleted: "D", change: "M", "rename-pure": "R", "rename-changed": "R" };
const LINE_HEIGHT = 19;
const HEADER_HEIGHT = 35;

function workerPool() {
  try {
    return getOrCreateWorkerPoolSingleton({
      poolOptions: {
        workerFactory: () => new Worker(new URL("@pierre/diffs/worker/worker.js", import.meta.url), { type: "module" }),
        poolSize: 3,
      },
      highlighterOptions: { theme: DIFF_THEME, lineDiffType: "word", preferredHighlighter: "shiki-js" },
    });
  } catch {
    return undefined;
  }
}

export function parseGroup(group) {
  if (!group.patch.trim()) return [];
  const files = parsePatchFiles(group.patch).flatMap((commit) => commit.files);
  const raw = filePatches(group.patch);
  return files.map((fileDiff, index) => {
    const additions = fileDiff.hunks.reduce((sum, hunk) => sum + hunk.additionLines, 0);
    const deletions = fileDiff.hunks.reduce((sum, hunk) => sum + hunk.deletionLines, 0);
    const path = fileDiff.name;
    fileDiff.cacheKey = `${fileDiff.prevObjectId ?? ""}:${fileDiff.newObjectId ?? ""}:${path}:${fileDiff.hunks.length}:${additions}:${deletions}`;
    return {
      id: `${group.id}:${path}`,
      group: group.id,
      path,
      oldPath: fileDiff.prevName && fileDiff.prevName !== path ? fileDiff.prevName : null,
      code: STATUS[fileDiff.type] ?? "M",
      additions,
      deletions,
      fileDiff,
      patch: raw.length === files.length ? raw[index] : null,
    };
  });
}

function hunkAnchors(root, patch) {
  const anchors = new Map();
  for (const separator of root.querySelectorAll('[data-content] [data-separator="metadata"]')) {
    const key = hunkKey(separator.textContent);
    if (key) anchors.set(key, separator);
  }
  const first = splitHunks(patch).hunks[0]?.key;
  const columns = root.querySelectorAll("[data-content]");
  const top = columns[columns.length - 1]?.querySelector(':scope > [data-line-index^="0,"]');
  if (first && !anchors.has(first) && top) anchors.set(first, top);
  return anchors;
}

function hunkBar(actions, itemId, key) {
  const bar = document.createElement("div");
  bar.className = "hunk-actions";
  for (const [action, label] of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hunk-action";
    button.textContent = label;
    Object.assign(button.dataset, { diffAction: action, itemId, hunk: key });
    bar.appendChild(button);
  }
  return bar;
}

export class DiffViewer {
  constructor(host, { onActive, onHeaderAction, headerActions, hunkActions, headerKey, annotationsFor, renderAnnotation, onComment }) {
    this.headerKey = headerKey;
    this.host = host;
    this.annotationsFor = annotationsFor;
    this.renderAnnotationNode = renderAnnotation;
    this.onComment = onComment;
    this.onActive = onActive;
    this.onHeaderAction = onHeaderAction;
    this.headerActions = headerActions;
    this.hunkActions = hunkActions;
    this.items = [];
    this.byId = new Map();
    this.collapsed = new Set();
    this.versions = new Map();
    this.style = "split";
    this.wrap = true;
    this.zoom = 1;
    this.scheme = "dark";
    this.commenting = false;
    this.suppress = false;
    this.frame = 0;
    this.active = "";
    this.view = new CodeView(this.options(), workerPool());
    this.view.setup(host);
    this.view.subscribeToScroll(() => this.syncActive());
    host.addEventListener("click", (event) => this.onClick(event));
  }

  options() {
    return {
      theme: DIFF_THEME,
      themeType: this.scheme,
      useCSSClasses: true,
      diffStyle: this.style,
      diffIndicators: "bars",
      lineDiffType: "word",
      hunkSeparators: "metadata",
      stickyHeaders: true,
      overflow: this.wrap ? "wrap" : "scroll",
      itemMetrics: { lineHeight: Math.round(LINE_HEIGHT * this.zoom), diffHeaderHeight: Math.round(HEADER_HEIGHT * this.zoom) },
      layout: { gap: 0, paddingTop: 0, paddingBottom: 0 },
      unsafeCSS: HEADER_CSS + HUNK_CSS + TINT_CSS,
      enableGutterUtility: this.commenting,
      onGutterUtilityClick: (range, context) => this.onComment?.(range, this.byId.get(context?.item?.id)),
      renderAnnotation: (annotation) => this.renderAnnotationNode?.(annotation),
      renderHeaderMetadata: (fileDiff, context) => this.headerActions?.(this.byId.get(context?.item?.id)) ?? null,
      onPostRender: (node, _instance, phase, context) => {
        if (phase === "unmount") return;
        node.toggleAttribute("data-diffs-collapsed", this.collapsed.has(context?.item?.id));
        this.decorateHunks(node, this.byId.get(context?.item?.id));
      },
    };
  }

  decorateHunks(node, item) {
    const root = node.shadowRoot ?? node;
    for (const bar of root.querySelectorAll(".hunk-actions")) bar.remove();
    const actions = item ? this.hunkActions?.(item) : null;
    if (!actions?.length) return;
    for (const [key, anchor] of hunkAnchors(root, item.patch)) anchor.appendChild(hunkBar(actions, item.id, key));
  }

  configure({ style = this.style, wrap = this.wrap, zoom = this.zoom, scheme = this.scheme, commenting = this.commenting }) {
    if (style === this.style && wrap === this.wrap && zoom === this.zoom && scheme === this.scheme && commenting === this.commenting) return;
    this.commenting = commenting;
    this.style = style;
    this.wrap = wrap;
    this.zoom = zoom;
    this.scheme = scheme;
    this.view.setOptions(this.options());
  }

  setItems(items) {
    this.items = items;
    this.byId = new Map(items.map((item) => [item.id, item]));
    for (const id of [...this.collapsed]) if (!this.byId.has(id)) this.collapsed.delete(id);
    this.publish();
    const langs = new Set();
    for (const item of items) {
      const lang = getFiletypeFromFileName(item.path);
      if (lang && lang !== "text") langs.add(lang);
    }
    if (langs.size) void preloadHighlighter({ themes: [DIFF_THEME.light, DIFF_THEME.dark], langs: [...langs] }).catch(() => undefined);
  }

  publish() {
    const versions = new Map();
    this.view.setItems(
      this.items.map((item) => {
        const collapsed = this.collapsed.has(item.id);
        const annotations = this.annotationsFor?.(item) ?? [];
        const signature = `${item.fileDiff.cacheKey}:${collapsed ? 1 : 0}:${this.headerKey?.(item) ?? ""}:${annotations.map((annotation) => annotation.metadata.key).join(",")}`;
        const previous = this.versions.get(item.id);
        const version = previous && previous.signature === signature ? previous : { signature, version: (previous?.version ?? 0) + 1 };
        versions.set(item.id, version);
        return { id: item.id, type: "diff", fileDiff: item.fileDiff, annotations, collapsed, version: version.version };
      }),
    );
    this.versions = versions;
  }

  toggle(id) {
    if (this.collapsed.has(id)) this.collapsed.delete(id);
    else this.collapsed.add(id);
    this.publish();
  }

  setCollapsed(id, value) {
    if (value) this.collapsed.add(id);
    else this.collapsed.delete(id);
    this.publish();
  }

  collapseIds(ids) {
    for (const id of ids) this.collapsed.add(id);
  }

  setAllCollapsed(value) {
    this.collapsed = value ? new Set(this.items.map((item) => item.id)) : new Set();
    this.publish();
  }

  reveal(id) {
    if (!this.byId.has(id)) return;
    if (this.collapsed.delete(id)) this.publish();
    this.setActive(id);
    this.suppress = true;
    this.view.scrollTo({ type: "item", id, align: "start", behavior: "instant" });
    requestAnimationFrame(() => {
      this.suppress = false;
    });
  }

  setActive(id) {
    if (id === this.active) return;
    this.active = id;
    this.onActive(id);
  }

  syncActive() {
    if (this.suppress || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const top = this.view.getScrollTop();
      let best = "";
      let bestTop = -Infinity;
      for (const entry of this.view.getRenderedItems()) {
        const itemTop = this.view.getTopForItem(entry.id);
        if (itemTop === undefined || itemTop > top + 4 || itemTop <= bestTop) continue;
        bestTop = itemTop;
        best = entry.id;
      }
      if (best) this.setActive(best);
    });
  }

  onClick(event) {
    const path = event.composedPath();
    const action = path.find((node) => node instanceof HTMLElement && node.dataset?.diffAction);
    const container = path.find((node) => node instanceof HTMLElement && node.tagName?.toLowerCase() === "diffs-container");
    const rendered = container ? this.view.getRenderedItems().find((entry) => entry.element === container) : null;
    if (action) {
      event.stopPropagation();
      const id = action.dataset.itemId || rendered?.id;
      if (id) this.onHeaderAction(action.dataset.diffAction, this.byId.get(id), action.dataset.hunk);
      return;
    }
    const header = path.find((node) => node instanceof HTMLElement && node.hasAttribute?.("data-diffs-header"));
    if (header && rendered) this.toggle(rendered.id);
  }

  themeChanged(scheme) {
    this.configure({ scheme });
    this.view.onThemeChange();
  }
}
