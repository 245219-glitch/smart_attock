import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import BrandMark from "./BrandMark";

export default function Footer() {
  const { user, can } = useAuth();
  return (
    <footer className="foot">
      <svg className="foot-wall" viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="fmerlon" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 0 V14 H6 V26 H34 V14 H40 V0 Z" fill="#F7FAF9" /></pattern></defs>
        <rect width="1440" height="40" fill="url(#fmerlon)" />
      </svg>
      <div className="foot-inner">
        <div className="foot-brand">
          <BrandMark className="foot-mark" />
          <div>
            <strong>Smart Tourism</strong>
            <p>AI day-trip planner for Attock, Taxila and Islamabad. An AI Lab project.</p>
            <p className="foot-urdu" lang="ur" dir="rtl">سفر کی منصوبہ بندی، آسان</p>
          </div>
        </div>
        <div className="foot-cols">
          <nav aria-label="Explore">
            <h4>Explore</h4>
            <Link to="/plan">Plan a trip</Link>
            <Link to="/lab">Algorithm lab</Link>
            <Link to="/about">How it works</Link>
          </nav>
          <nav aria-label="Your account">
            <h4>Account</h4>
            {user ? <Link to="/account">My account</Link> : <Link to="/login">Sign in</Link>}
            {!user && <Link to="/register">Create account</Link>}
            <Link to="/trips">Saved trips</Link>
            {can("places:edit") && <Link to="/guide">Guide desk</Link>}
            {can("users:manage") && <Link to="/admin">Admin</Link>}
          </nav>
          <nav aria-label="Regions">
            <h4>Regions</h4>
            <span>Attock</span><span>Taxila &amp; Wah</span><span>Islamabad &amp; Rawalpindi</span>
          </nav>
        </div>
      </div>
      <p className="foot-fine">
        Built with React, Flask and SQLite. Search algorithms written from scratch; no outside routing service.
        Map tiles © OpenStreetMap contributors. Dataset figures are approximate.
      </p>
    </footer>
  );
}
