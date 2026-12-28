// Keep in step with supported_extensions() in backend/src/ingest.py.
export const UPLOAD_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".csv"];
export const UPLOAD_ACCEPT = UPLOAD_EXTENSIONS.join(",");

export const isSupportedUpload = (file) =>
  UPLOAD_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension));

/** User-facing outcome of an upload, including files the server could not process. */
export function uploadSummary({ documents = 0, skipped = [] }) {
  return {
    added: `${documents} document${documents === 1 ? "" : "s"} added to the knowledge workspace.`,
    failed: skipped.map(({ file, error }) => `${file}: ${error}`),
  };
}
