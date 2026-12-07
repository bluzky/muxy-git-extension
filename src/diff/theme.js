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
