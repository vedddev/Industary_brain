import { useCallback } from "react";
import { useLocalStorage } from "./useLocalStorage";
import { apiKeyStorageKey, DEFAULT_PROVIDER, PROVIDERS, providerStorageKey } from "../utils/providers";

/** The chosen AI provider and its key. Call it once per workspace and pass the result down, so every part agrees. */
export function useProviderKey(workspaceId) {
  const [provider, setProvider] = useLocalStorage(providerStorageKey(workspaceId), DEFAULT_PROVIDER);
  const [apiKey, setApiKey] = useLocalStorage(apiKeyStorageKey(workspaceId, provider), "");
  const saveKey = useCallback((value) => setApiKey(value.trim()), [setApiKey]);
  const removeKey = useCallback(() => setApiKey(""), [setApiKey]);
  const providerLabel = PROVIDERS.find(({ id }) => id === provider)?.label ?? provider;
  return { provider, setProvider, providerLabel, apiKey, hasKey: Boolean(apiKey.trim()), saveKey, removeKey };
}
