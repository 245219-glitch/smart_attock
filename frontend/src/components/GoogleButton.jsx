// Google's own sign-in button. Google hands us a signed token; the backend checks it.
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { useSettings } from "../settings";

let loading;
function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error("blocked")));
    s.onerror = () => { loading = undefined; s.remove(); reject(new Error("blocked")); };
    document.head.appendChild(s);
  });
  return loading;
}

export default function GoogleButton({ onCredential }) {
  const { googleId } = useAuth();
  const { t, lang } = useI18n();
  const { dark } = useSettings();
  const box = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!googleId) return undefined;
    let alive = true;
    loadGoogle().then((id) => {
      if (!alive || !box.current) return;
      id.initialize({ client_id: googleId, callback: (r) => handler.current(r.credential) });
      box.current.replaceChildren();
      id.renderButton(box.current, {
        theme: dark ? "filled_black" : "outline", size: "large", shape: "rectangular", text: "continue_with",
        width: Math.min(400, box.current.clientWidth || 320), locale: lang });
    }).catch(() => alive && setBlocked(true));
    return () => { alive = false; };
  }, [googleId, dark, lang]);

  // Visitors never see setup notes: this one only appears on the development server.
  if (!googleId) return import.meta.env.DEV ? <p className="note">{t("login.googleOff")}</p> : null;
  return (
    <>
      {blocked ? <p className="note">{t("login.googleBlocked")}</p> : <div className="google" ref={box} />}
      <p className="or"><span>{t("login.or")}</span></p>
    </>
  );
}
