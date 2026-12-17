// auth.jsx - who is using the site: a signed-in user, a guest, or nobody yet.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

const GUEST_KEY = "smart-attock-guest";
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const readGuest = () => { try { return localStorage.getItem(GUEST_KEY) === "1"; } catch { return false; } };
const writeGuest = (v) => { try { v ? localStorage.setItem(GUEST_KEY, "1") : localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [guest, setGuest] = useState(readGuest);
  const [checking, setChecking] = useState(!!getToken());   // is the saved token still valid?

  useEffect(() => {
    if (!getToken()) return;
    api.me().then((r) => setUser(r.user)).catch(() => setToken("")).finally(() => setChecking(false));
  }, []);

  const finish = (r) => { setToken(r.token); setUser(r.user); writeGuest(false); setGuest(false); return r.user; };
  const login = useCallback(async (email, password) => finish(await api.login(email, password)), []);
  const register = useCallback(async (name, email, password) => finish(await api.register(name, email, password)), []);
  const continueAsGuest = useCallback(() => { writeGuest(true); setGuest(true); }, []);
  const logout = useCallback(() => { setToken(""); setUser(null); writeGuest(false); setGuest(false); }, []);

  return <Ctx.Provider value={{ user, guest, checking, login, register, continueAsGuest, logout }}>{children}</Ctx.Provider>;
}