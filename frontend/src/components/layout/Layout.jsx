import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import useReveal from "../../hooks/useReveal";
import Footer from "./Footer";
import Navbar from "./Navbar";

/** Every page: navbar, the page itself, footer. Scrolls to the top on page change. */
export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useReveal(pathname);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Navbar />
      <main id="main" className="page">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
