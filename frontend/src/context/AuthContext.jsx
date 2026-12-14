// AuthContext - who is signed in, their role and what they may do.
// The session itself is an HttpOnly cookie set by Flask; this only mirrors /api/auth/me.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export const ROLE_LABELS = { guest: "Guest", traveler: "Traveler", guide: "Local guide", admin: "Admin" };

/** Where each account type lands after signing in. */
export const HOME_FOR_ROLE = { admin: "/admin", guide: "/guide", traveler: "/account" };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, role: "guest", permissions: [], loading: true });
  const [config, setConfig] = useState({ account_types: [], demo_accounts: [] });

  const apply = useCallback((out) => setState({
    user: out.user, role: out.role, permissions: out.permissions || [], loading: false,
  }), []);

  const refresh = useCallback(() => api.me().then(apply).catch(() => setState((s) => ({ ...s, loading: false }))), [apply]);

  useEffect(() => {
    refresh();
    api.authConfig().then(setConfig).catch(() => {});
    // any 401 from the API means the session ended (expired, signed out elsewhere, disabled)
    const onSignedOut = () => refresh();
    window.addEventListener("st:signed-out", onSignedOut);
    return () => window.removeEventListener("st:signed-out", onSignedOut);
  }, [refresh]);

  const login = useCallback(async (email, password) => { const out = await api.login(email, password); apply(out); return out; }, [apply]);
  const register = useCallback(async (data) => { const out = await api.register(data); apply(out); return out; }, [apply]);
  const logout = useCallback(async () => { const out = await api.logout(); apply(out); }, [apply]);
  const logoutEverywhere = useCallback(async () => { const out = await api.logoutEverywhere(); apply(out); }, [apply]);
  const updateMe = useCallback(async (data) => { const out = await api.updateMe(data); apply(out); return out; }, [apply]);
  const requestGuide = useCallback(async (note) => { const out = await api.requestGuide(note); apply(out); return out; }, [apply]);
  const googleSignIn = useCallback(async (credential, extra) => { const out = await api.google(credential, extra); apply(out); return out; }, [apply]);
  const googleLink = useCallback(async (credential) => { const out = await api.googleLink(credential); apply(out); return out; }, [apply]);
  const googleUnlink = useCallback(async () => { const out = await api.googleUnlink(); apply(out); return out; }, [apply]);

  const value = useMemo(() => ({
    ...state, config, refresh, login, register, logout, logoutEverywhere, updateMe, requestGuide,
    googleSignIn, googleLink, googleUnlink,
    can: (perm) => state.permissions.includes(perm),
  }), [state, config, refresh, login, register, logout, logoutEverywhere, updateMe, requestGuide,
      googleSignIn, googleLink, googleUnlink]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
