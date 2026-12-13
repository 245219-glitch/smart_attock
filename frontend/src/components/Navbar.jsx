
import { useEffect, useState } from "react";

export default function Navbar({ tripCount }) {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={"bar" + (solid ? " solid" : "")}>
      <a className="brand" href="#top" aria-label="Smart Tourism home">
        <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="20" fill="#F0A21A" />
          <path d="M7 15 C 12 10, 15 20, 20 15 S 28 10, 33 15" fill="none" stroke="#5E6C37" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M7 22 C 12 17, 15 27, 20 22 S 28 17, 33 22" fill="none" stroke="#0B2530" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M7 29 C 12 24, 15 34, 20 29 S 28 24, 33 29" fill="none" stroke="#1E6AA0" strokeWidth="3.4" strokeLinecap="round" />
        </svg>

        <span className="brand-name">Smart Tourism</span>
        <span className="brand-urdu" lang="ur" dir="rtl">سیاحت</span>
      </a>

      <nav aria-label="Main">
        <a href="#plan">Plan a trip</a>
        <a href="#compare">Compare</a>
        <a href="#saved">Saved trips{tripCount > 0 && <span className="count">{tripCount}</span>}</a>
        <a href="#how">How it works</a>
      </nav>
    </header>
  );
}
