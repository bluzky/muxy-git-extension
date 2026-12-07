export const VIEWED = "VIEWED";
export const UNVIEWED = "UNVIEWED";
export const DISMISSED = "DISMISSED";

export function viewedIds(items, states, skip = new Set()) {
  return items.filter((item) => states[item.path] === VIEWED && !skip.has(item.id)).map((item) => item.id);
}

export function viewedProgress(items, states) {
  return { viewed: items.filter((item) => states[item.path] === VIEWED).length, total: items.length };
}
