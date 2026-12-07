export function newStagedIds(previous, next) {
  const known = new Set(previous.map((item) => item.id));
  return next.filter((item) => item.group === "staged" && !known.has(item.id)).map((item) => item.id);
}
