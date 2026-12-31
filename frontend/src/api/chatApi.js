import axios from "axios";
import { API_URL, getCsrfToken } from "./authApi";

const api = axios.create({
  // Match authApi: use Vite's same-origin /api proxy locally so the HTTP-only
  // SameSite=Lax session cookie belongs to localhost rather than 127.0.0.1.
  baseURL: API_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getCsrfToken();
  if (token && config.method !== "get") config.headers.set("X-CSRF-Token", token);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // /chat can also return 401 for an invalid provider API key. Only the
    // backend's session-auth response means the browser session expired.
    if (error?.response?.status === 401 && error.response.data?.error === "Authentication required.") {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  },
);

export async function sendChatMessage(question, { provider = "groq", apiKey = "", history = [], tags, signal } = {}) {
  const response = await api.post("/chat", {
    question,
    provider,
    api_key: apiKey,
    history,
    tags,
  }, { signal });

  return response.data;
}

/** Resolves if the provider accepts the key; otherwise rejects with the reason. */
export async function testProviderKey(provider, apiKey, { signal } = {}) {
  const response = await api.post("/provider/test", { provider, api_key: apiKey }, { signal });
  return response.data;
}

/** `onProgress` receives how much has been sent, from 0 to 1. After 1 the server still has to read the files. */
export async function uploadDocuments(files, { signal, onProgress } = {}) {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const response = await api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    signal,
    onUploadProgress: ({ loaded, total }) => { if (total) onProgress?.(loaded / total); },
  });

  return response.data;
}

export function getApiError(error, fallback) {
  const message = error?.response?.data?.error || error?.response?.data?.message;
  if (message) return message;
  if (error?.isAxiosError) return error.response ? fallback : "We can't reach the server. Check your connection and try again.";
  return error?.message || fallback;
}

export async function getServiceHealth() {
  const response = await api.get("/health");
  return response.data;
}

export async function listDocuments({ signal } = {}) {
  const response = await api.get("/documents", { signal });
  return response.data;
}

/** A Blob for PDFs, { text, truncated } for everything else. */
export async function getDocumentPreview({ id, file_type: type }, { signal } = {}) {
  try {
    const response = await api.get(`/documents/${id}/preview`, { signal, responseType: type === "pdf" ? "blob" : "json" });
    return response.data;
  } catch (error) {
    // When a Blob was asked for, the error message arrives as one too.
    if (error?.response?.data instanceof Blob) error.response.data = JSON.parse(await error.response.data.text().catch(() => "{}") || "{}");
    throw error;
  }
}

/** Replaces a document's tags; returns the updated document. */
export async function saveDocumentTags(id, tags) {
  const response = await api.put(`/documents/${id}/tags`, tags);
  return response.data;
}

export async function loadSampleDocuments({ signal } = {}) {
  const response = await api.post("/samples", null, { signal });
  return response.data;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}

export default api;
