// GoogleButton - Google's own "Sign in with Google" button (their brand rules ask for it),
// sized to its container. onCredential gets the ID token, which the server verifies.
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { loadGoogle } from "../../lib/google";

const TEXT = { signin: "signin_with", signup: "signup_with", link: "continue_with" };

export default function GoogleButton({ mode = "signin", onCredential, disabled = false }) {
  const { config } = useAuth();
  const clientId = config.google_client_id;
  const box = useRef(null);
  const handler = useRef(onCredential);
  const [state, setState] = useState("loading");     // loading | ready | error
  handler.current = onCredential;

  useEffect(() => {
    if (!clientId) return undefined;
    let alive = true;
    loadGoogle().then((google) => {
      if (!alive || !box.current) return;
      google.accounts.id.initialize({
        client_id: clientId,
        callback: (resp) => handler.current?.(resp.credential),
        ux_mode: "popup",
        auto_select: false,
        cancel_on_tap_outside: true,
        context: mode === "signup" ? "signup" : "signin",
      });
      const slot = box.current.parentElement;            // the button itself is empty until Google draws it
      const width = Math.min(400, Math.max(220, Math.round(slot.getBoundingClientRect().width)));
      box.current.innerHTML = "";
      google.accounts.id.renderButton(box.current, {
        type: "standard", theme: "outline", size: "large", shape: "pill", logo_alignment: "left",
        text: TEXT[mode] || "signin_with", width,
      });
      setState("ready");
    }).catch(() => alive && setState("error"));
    return () => { alive = false; };
  }, [clientId, mode]);

  if (!clientId) return null;
  return (
    <div className={"google-slot" + (disabled ? " busy" : "")} aria-busy={state === "loading"}>
      {state === "loading" && <div className="google-skeleton" aria-hidden="true"><span className="g-logo" />Loading Google…</div>}
      {state === "error" && <p className="google-error">Google sign-in could not load. Check your connection or ad blocker, or use email below.</p>}
      <div ref={box} className="google-btn" />
    </div>
  );
}

/** "or" divider shown between Google and the email form. */
export function OrDivider({ children = "or use email" }) {
  return <div className="or-divider"><span>{children}</span></div>;
}
