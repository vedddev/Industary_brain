export const TAG_KINDS = [{ id: "plant", label: "Plant" }, { id: "machine", label: "Machine" }, { id: "type", label: "Document type" }];

// Keep in step with DOCUMENT_TYPES in backend/src/documents.py.
export const DOCUMENT_TYPES = { manual: "Manual", sop: "SOP", maintenance_log: "Maintenance log", safety_report: "Safety report" };

export const NO_TAGS = { plant: [], machine: [], type: [] };
export const tagLabel = (kind, value) => (kind === "type" ? DOCUMENT_TYPES[value] ?? value : value);

/** Every tag of a document or a selection, as readable names. */
export const tagNames = (tags) => TAG_KINDS.flatMap(({ id }) => (tags?.[id] ?? []).map((value) => tagLabel(id, value)));

/** The tags in use, sorted, by kind. */
export function tagsInUse(documents) {
  return Object.fromEntries(TAG_KINDS.map(({ id }) => {
    const values = new Set(documents.flatMap((doc) => doc.tags?.[id] ?? []));
    return [id, [...values].sort((a, b) => tagLabel(id, a).localeCompare(tagLabel(id, b)))];
  }));
}

/** Drops selected tags that no document has any more. */
export const pruneTags = (selected, inUse) => Object.fromEntries(TAG_KINDS.map(({ id }) => [id, selected[id].filter((value) => inUse[id].includes(value))]));

/** Same rule as the server: every kind that has a selection must match, by any of its values. */
export const matchesTags = (doc, selected) => TAG_KINDS.every(({ id }) => !selected[id].length || selected[id].some((value) => doc.tags?.[id]?.includes(value)));

export const toggleTag = (selected, kind, value) => ({
  ...selected,
  [kind]: selected[kind].includes(value) ? selected[kind].filter((item) => item !== value) : [...selected[kind], value],
});
