const MIN_LINE = 12; // shorter lines turn up in too many places to be a safe match

/** Drops spaces and hyphens and ignores case, which differ between text extractors, and keeps where each character came from. */
function squash(text) {
  let chars = "";
  const from = [];
  let at = 0;
  for (const symbol of text) {
    for (const plain of symbol.normalize("NFKC").toLowerCase()) {
      if (!/[\s\u00ad\u2010-\u2015-]/u.test(plain)) { chars += plain; for (let i = 0; i < plain.length; i += 1) from.push(at); }
    }
    at += symbol.length;
  }
  return { chars, from };
}

/**
 * Finds a cited passage in a document's text, as sorted [start, end) ranges. It looks for the whole passage, then
 * for its separate lines in case the text comes in another order. Returns [] rather than marking a wrong place.
 */
export function findPassage(text, passage) {
  const hay = squash(text);
  const locate = (part) => {
    const needle = squash(part).chars;
    const at = needle ? hay.chars.indexOf(needle) : -1;
    return at < 0 ? null : [hay.from[at], hay.from[at + needle.length - 1] + 1];
  };
  const whole = locate(passage);
  if (whole) return [whole];
  const lines = passage.split("\n").filter((line) => squash(line).chars.length >= MIN_LINE).map(locate).filter(Boolean);
  lines.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of lines) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** Cuts text[from, from + text.length) into { text, marked } pieces along the ranges. */
export function markPieces(text, ranges, from = 0) {
  const pieces = [];
  let at = 0;
  for (const [start, end] of ranges) {
    const a = Math.max(start - from, at);
    const b = Math.min(end - from, text.length);
    if (b <= a) continue;
    if (a > at) pieces.push({ text: text.slice(at, a), marked: false });
    pieces.push({ text: text.slice(a, b), marked: true });
    at = b;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), marked: false });
  return pieces;
}
