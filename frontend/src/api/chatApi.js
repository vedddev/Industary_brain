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

export async function sendChatMessage(question, { provider = "groq", apiKey = "", history = [], signal } = {}) {
  const response = await api.post("/chat", {
    question,
    provider,
    api_key: apiKey,
    history,
  }, { signal });

  return response.data;
}

export async function uploadDocuments(files, { signal } = {}) {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const response = await api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    signal,
  });

  return response.data;
}

export function getApiError(error, fallback) {
  const message = error?.response?.data?.error || error?.response?.data?.message;
  return message || error?.message || fallback;
}

export async function getServiceHealth() {
  const response = await api.get("/health");
  return response.data;
}

export async function listDocuments({ signal } = {}) {
  const response = await api.get("/documents", { signal });
  return response.data;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}

export default api;
