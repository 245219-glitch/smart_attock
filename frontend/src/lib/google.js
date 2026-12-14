// google.js - loads Google Identity Services (the "Sign in with Google" button) once.
let loading = null;

export function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error("Google did not load")));
      s.onerror = () => { loading = null; reject(new Error("Could not reach Google. Check your connection or ad blocker.")); };
      document.head.appendChild(s);
    });
  }
  return loading;
}
