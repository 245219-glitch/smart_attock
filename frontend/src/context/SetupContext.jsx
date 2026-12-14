// SetupContext - places, roads and options loaded from /api/setup (reload after a guide edits a place).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const SetupContext = createContext(null);

export function SetupProvider({ children }) {
  const [state, setState] = useState({ setup: null, error: "", loading: true });

  const reload = useCallback(() => api.setup()
    .then((setup) => setState({ setup, error: "", loading: false }))
    .catch(() => setState((s) => ({ ...s, loading: false,
                                    error: s.setup ? "" : "Could not load the places. Is the Flask server running?" }))), []);

  useEffect(() => { reload(); }, [reload]);

  return <SetupContext.Provider value={{ ...state, reload }}>{children}</SetupContext.Provider>;
}

export const useSetup = () => useContext(SetupContext);
