const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
export const CITE_PREFIX = "#cite-";

const link = (number) => ({ type: "link", url: `${CITE_PREFIX}${number}`, children: [{ type: "text", value: `[${number}]` }] });

function split(value, known) {
  const nodes = [];
  let at = 0;
  for (const match of value.matchAll(CITATION)) {
    const numbers = match[1].split(",").map(Number);
    if (!numbers.every((number) => known.has(number))) continue; // not one of this answer's sources: leave the text alone
    if (match.index > at) nodes.push({ type: "text", value: value.slice(at, match.index) });
    nodes.push(...numbers.map(link));
    at = match.index + match[0].length;
  }
  if (at < value.length) nodes.push({ type: "text", value: value.slice(at) });
  return nodes;
}

/** Remark plugin: turns [2] or [1, 3] into links to those sources. Code and existing links are left alone. */
export function linkCitations({ known }) {
  const visit = (node) => {
    if (!node.children || node.type === "link") return;
    node.children = node.children.flatMap((child) => (child.type === "text" ? split(child.value, known) : [child]));
    node.children.forEach(visit);
  };
  return visit;
}
