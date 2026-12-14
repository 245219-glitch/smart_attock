// useReveal - fades .reveal elements in as they scroll into view (once each).
import { useEffect } from "react";

export default function useReveal(key) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".reveal:not(.in)"));
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => el.classList.add("in"));
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach((el) => io.observe(el));
    // content that loads later (places from the API) gets picked up too
    const mo = new MutationObserver(() => {
      document.querySelectorAll(".reveal:not(.in):not([data-watched])").forEach((el) => { el.dataset.watched = "1"; io.observe(el); });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [key]);
}
