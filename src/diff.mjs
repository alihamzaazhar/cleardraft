const tokenize = text => text.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*|[^\s]|\s+/gu) || [];
const key = token => /^\s+$/.test(token) ? ' ' : token;

function append(parts, text, changed) {
  if (!text) return;
  const last = parts.at(-1);
  if (last?.changed === changed) last.text += text;
  else parts.push({text, changed});
}

export function compareDrafts(original, rewrite) {
  const a = tokenize(original);
  const b = tokenize(rewrite);
  const before = [], after = [];
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && key(a[start]) === key(b[start])) {
    append(before, a[start], false);
    append(after, b[start], false);
    start++;
  }
  while (endA > start && endB > start && key(a[endA - 1]) === key(b[endB - 1])) {
    endA--;
    endB--;
  }
  const width = endB - start + 1;
  const cells = (endA - start + 1) * width;
  if (cells > 2_000_000) {
    append(before, a.slice(start, endA).join(''), true);
    append(after, b.slice(start, endB).join(''), true);
  } else {
    const table = new Uint32Array(cells);
    const at = (i, j) => (i - start) * width + j - start;
    for (let i = endA - 1; i >= start; i--) {
      for (let j = endB - 1; j >= start; j--) {
        table[at(i, j)] = key(a[i]) === key(b[j])
          ? 1 + table[at(i + 1, j + 1)]
          : Math.max(table[at(i + 1, j)], table[at(i, j + 1)]);
      }
    }
    let i = start, j = start;
    while (i < endA || j < endB) {
      if (i < endA && j < endB && key(a[i]) === key(b[j])) {
        append(before, a[i++], false);
        append(after, b[j++], false);
      } else if (j === endB || (i < endA && table[at(i + 1, j)] >= table[at(i, j + 1)])) {
        append(before, a[i++], true);
      } else {
        append(after, b[j++], true);
      }
    }
  }
  append(before, a.slice(endA).join(''), false);
  append(after, b.slice(endB).join(''), false);
  return {before, after};
}
