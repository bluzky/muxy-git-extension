export const DIFF_THEME = { light: "github-light-default", dark: "github-dark-default" };

export const HEADER_CSS = `
[data-diffs-header][data-diffs-header] {
  cursor: pointer;
  background-color: var(--muxy-background);
  background-image: linear-gradient(var(--diff-header-bg), var(--diff-header-bg));
  border-bottom: 1px solid var(--diff-header-border);
  min-height: 0;
  height: calc(34px * var(--diff-zoom, 1));
}
[data-diffs-header][data-diffs-header]:hover {
  background-image: linear-gradient(var(--diff-header-hover), var(--diff-header-hover));
}
[data-diffs-header] [data-title] {
  font-weight: 600;
}
.dh-actions {
  display: inline-flex;
  gap: 4px;
  margin-left: 8px;
}
.dh-action {
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--muxy-border);
  border-radius: 4px;
  background: var(--muxy-background);
  color: var(--muxy-foreground);
  font: 500 11px -apple-system, system-ui, sans-serif;
  cursor: default;
}
.dh-action:hover {
  background: var(--muxy-hover);
}
`;

export const TINT_CSS = `
[data-line], [data-no-newline] {
  --mix-light: calc(100% - var(--diff-tint));
  --mix-dark: calc(100% - var(--diff-tint));
}
[data-gutter-buffer], [data-column-number] {
  --mix-light: calc(100% - var(--diff-tint-number));
  --mix-dark: calc(100% - var(--diff-tint-number));
}
@media (pointer: fine) {
  [data-line-type^="change-"][data-hovered] {
    --mix-light: calc(100% - var(--diff-tint-hover));
    --mix-dark: calc(100% - var(--diff-tint-hover));
  }
}
`;

export const HUNK_CSS = `
[data-gutter] > [data-separator="metadata"] {
  position: relative;
}
.hunk-expand {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  background: var(--diffs-bg-separator, var(--muxy-diff-hunk));
}
.hunk-expand-btn {
  display: flex;
  min-height: 0;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muxy-foreground-muted, var(--diffs-fg-number));
  cursor: pointer;
}
.hunk-expand-btn:hover {
  background: var(--muxy-accent);
  color: var(--muxy-accent-foreground, #fff);
}
.hunk-expand-btn:focus-visible {
  outline: 1px solid var(--muxy-accent);
  outline-offset: -1px;
}
[data-content] > [data-line-index^="0,"] {
  position: relative;
}
.hunk-actions {
  position: absolute;
  top: 0;
  right: 8px;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}
.hunk-action {
  padding: 0;
  border: 0;
  background: none;
  color: var(--muxy-foreground-muted, var(--diffs-fg-number));
  font: 500 11px -apple-system, system-ui, sans-serif;
  cursor: pointer;
}
.hunk-action:hover {
  color: var(--muxy-accent, var(--muxy-foreground));
  text-decoration: underline;
}
.hunk-action:focus-visible {
  outline: 1px solid var(--muxy-accent);
  outline-offset: 2px;
  border-radius: 2px;
}
[data-line] > .hunk-actions {
  opacity: 0;
  transition: opacity 120ms ease-out;
}
[data-line]:hover > .hunk-actions,
[data-line] > .hunk-actions:focus-within {
  opacity: 1;
}
@media (hover: none) {
  [data-line] > .hunk-actions {
    opacity: 1;
  }
}
`;

export const FIND_CSS = `
::highlight(diff-find) {
  background-color: #ffe066;
  color: #1f2328;
}
::highlight(diff-find-current) {
  background-color: #ff8c00;
  color: #000;
  text-decoration: underline 2px #000;
  text-underline-offset: 3px;
}
`;
