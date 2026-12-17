// auth.jsx - who is using the site: a signed-in user, or a guest. Nobody is forced to log in.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(!!getToken());
  const [googleId, setGoogleId] = useState(null);

  useEffect(() => {
    api.authConfig().then((c) => setGoogleId(c.google_client_id)).catch(() => {});
    if (!getToken()) return;
    api.me().then((r) => setUser(r.user))
      .catch((e) => { if (e.status === 401) setToken(""); })      // a server hiccup must not log anyone out
      .finally(() => setChecking(false));
  }, []);

  const finish = (r) => { setToken(r.token); setUser(r.user); return r; };
  const login = useCallback(async (email, password) => finish(await api.login(email, password)), []);
  const register = useCallback(async (name, email, password) => finish(await api.register(name, email, password)), []);
  const google = useCallback(async (credential) => finish(await api.google(credential)), []);
  const logout = useCallback(() => { setToken(""); setUser(null); }, []);
  const logoutAll = useCallback(async () => { await api.logoutAll(); setToken(""); setUser(null); }, []);

  return <Ctx.Provider value={{ user, checking, googleId, login, register, google, logout, logoutAll }}>{children}</Ctx.Provider>;
}
