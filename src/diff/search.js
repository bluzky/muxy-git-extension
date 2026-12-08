export const MATCH_LIMIT = 5000;

function clean(line) {
  return line.replace(/\r?\n$/, "");
}

function* hunkLines(fileDiff) {
  for (const hunk of fileDiff.hunks) {
    let oldLine = hunk.deletionStart;
    let newLine = hunk.additionStart;
    for (const block of hunk.hunkContent) {
      if (block.type === "context") {
        for (let i = 0; i < block.lines; i += 1) yield { side: "additions", lineNumber: newLine + i, twin: oldLine + i, text: fileDiff.additionLines[block.additionLineIndex + i] ?? "" };
        oldLine += block.lines;
        newLine += block.lines;
        continue;
      }
      for (let i = 0; i < block.deletions; i += 1) yield { side: "deletions", lineNumber: oldLine + i, text: fileDiff.deletionLines[block.deletionLineIndex + i] ?? "" };
      for (let i = 0; i < block.additions; i += 1) yield { side: "additions", lineNumber: newLine + i, text: fileDiff.additionLines[block.additionLineIndex + i] ?? "" };
      oldLine += block.deletions;
      newLine += block.additions;
    }
  }
}

export function findMatches(items, query, caseSensitive = false, limit = MATCH_LIMIT) {
  const matches = [];
  if (!query) return matches;
  const needle = caseSensitive ? query : query.toLowerCase();
  for (const item of items) {
    for (const line of hunkLines(item.fileDiff)) {
      const text = clean(line.text);
      const haystack = caseSensitive ? text : text.toLowerCase();
      for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) {
        matches.push({ id: item.id, side: line.side, lineNumber: line.lineNumber, twin: line.twin ?? null, column: at, length: needle.length });
        if (matches.length >= limit) return matches;
      }
    }
  }
  return matches;
}
