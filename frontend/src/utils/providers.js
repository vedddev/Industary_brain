export const PROVIDERS = [
  { id: "groq", label: "Groq" },
  { id: "gemini", label: "Google Gemini" },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
];
export const DEFAULT_PROVIDER = "groq";

const keyPrefix = (workspaceId) => `iki:${workspaceId}:provider-api-key`;

export const providerStorageKey = (workspaceId) => `iki:${workspaceId}:provider`;

/** Groq keeps the original, unsuffixed name so keys saved by earlier versions still work. */
export const apiKeyStorageKey = (workspaceId, provider) =>
  provider === DEFAULT_PROVIDER ? keyPrefix(workspaceId) : `${keyPrefix(workspaceId)}:${provider}`;

export const clearProviderKeys = (workspaceId) => {
  for (const { id } of PROVIDERS) window.localStorage.removeItem(apiKeyStorageKey(workspaceId, id));
};
