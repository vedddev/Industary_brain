import { tagNames } from "./tags";

export const formatSize = (bytes) => {
  if (!Number.isFinite(bytes)) return null;
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (value) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null;
};

export const typeLabel = (doc) => (doc.file_type || "file").toUpperCase();

/** "PDF · 12 pages · 104 KB · Uploaded 28 Dec 2026", leaving out whatever is unknown. */
export function documentDetails(doc) {
  const date = formatDate(doc.created_at);
  return [typeLabel(doc), doc.pages && `${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`, formatSize(doc.size), date && `Uploaded ${date}`].filter(Boolean).join(" · ");
}

/** `query` matches names and tags. */
export function filterDocuments(documents, { query, type }) {
  const wanted = query.trim().toLowerCase();
  return documents.filter((doc) => (!type || typeLabel(doc) === type) && [doc.name, ...tagNames(doc.tags)].some((text) => text.toLowerCase().includes(wanted)));
}

export const newestFirst = (documents) => [...documents].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
