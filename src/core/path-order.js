export function compareNames(a, b) {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (x !== y) return x < y ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function comparePaths(a, b) {
  const left = a.split("/");
  const right = b.split("/");
  const length = Math.min(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    if (left[i] === right[i]) continue;
    const leftDir = i < left.length - 1;
    const rightDir = i < right.length - 1;
    if (leftDir !== rightDir) return leftDir ? -1 : 1;
    return compareNames(left[i], right[i]);
  }
  return left.length - right.length;
}
