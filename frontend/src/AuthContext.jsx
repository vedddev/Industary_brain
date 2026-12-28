import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { fetchCurrentUser, logoutAccount, setCsrfToken as setRequestCsrfToken } from "./api/authApi";
import { clearProviderKeys } from "./utils/providers";

const AuthContext = createContext(null);
const LEGACY_WORKSPACE_KEYS = ["api_key", "provider", "forge_chats", "forge_active_chat", "forge_model", "iki_documents"];

const clearLegacyWorkspaceStorage = () => {
  for (const key of LEGACY_WORKSPACE_KEYS) window.localStorage.removeItem(key);
};

/** Cookie-session authentication state. No session token is persisted in browser storage. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [, setCsrfToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionVersion = useRef(0);

  const login = useCallback((sessionUser) => {
    if (!sessionUser || typeof sessionUser !== "object") return;
    sessionVersion.current += 1;
    setLoading(false);
    const { csrf_token: token, ...publicUser } = sessionUser;
    clearLegacyWorkspaceStorage();
    setUser((previous) => {
      if (previous?.id && previous.id !== publicUser.id) {
        clearProviderKeys(previous.id);
      }
      return publicUser;
    });
    setCsrfToken(token || null);
    setRequestCsrfToken(token || null);
  }, []);

  const logout = useCallback(async () => {
    sessionVersion.current += 1;
    // Unmount account-scoped workspace state before waiting on the network.
    // This also aborts any chat/upload work owned by that workspace.
    if (user?.id) clearProviderKeys(user.id);
    clearLegacyWorkspaceStorage();
    setUser(null);
    setCsrfToken(null);
    try {
      await logoutAccount();
    } catch {
      // Local isolation still takes effect if the server cannot be reached.
    } finally {
      // Clear the request client's CSRF token even if the session has expired.
      setRequestCsrfToken(null);
    }
  }, [user?.id]);

  useEffect(() => {
    let mounted = true;
    const version = sessionVersion.current;
    const controller = new AbortController();
    fetchCurrentUser(controller.signal)
      .then((sessionUser) => {
        if (mounted && version === sessionVersion.current) login(sessionUser);
      })
      .catch(() => {
        // 401 is the normal guest/expired-session state. The API client keeps the error available
        // to explicit callers, but session restoration should not surface a toast on page load.
        if (mounted && version === sessionVersion.current) {
          setUser(null);
          setCsrfToken(null);
        }
      })
      .finally(() => { if (mounted && version === sessionVersion.current) setLoading(false); });
    return () => { mounted = false; controller.abort(); };
  }, [login]);

  useEffect(() => {
    const expired = () => { sessionVersion.current += 1; setUser(null); setCsrfToken(null); setRequestCsrfToken(null); setLoading(false); };
    window.addEventListener("auth:expired", expired);
    return () => window.removeEventListener("auth:expired", expired);
  }, []);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    loading,
    login,
    logout,
  }), [user, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider.");
  return context;
}
