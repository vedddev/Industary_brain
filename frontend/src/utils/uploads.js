// Keep in step with supported_extensions() in backend/src/ingest.py.
export const UPLOAD_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".csv"];
export const UPLOAD_ACCEPT = UPLOAD_EXTENSIONS.join(",");

export const isSupportedUpload = (file) =>
  UPLOAD_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension));
