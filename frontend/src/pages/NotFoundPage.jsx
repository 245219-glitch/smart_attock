import { Link } from "react-router-dom";
import PageHeader from "../components/layout/PageHeader";

export default function NotFoundPage() {
  return (
    <>
      <PageHeader eyebrow="404" title="This page is not on the map" />
      <div className="page-body">
        <div className="empty-state">
          <p>The address may be mistyped, or the page has moved.</p>
          <div className="actions center"><Link className="btn primary" to="/">Back to the home page</Link></div>
        </div>
      </div>
    </>
  );
}
