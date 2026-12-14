import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import PlaceArt from "../common/PlaceArt";

export default function CtaBand() {
  const { user } = useAuth();
  return (
    <section className="cta-band reveal" aria-label="Get started">
      <div className="cta-inner">
        <div className="cta-art"><PlaceArt tag="rivers" name="cta" /></div>
        <div className="cta-copy">
          <h2>Your next day out is a few clicks away.</h2>
          <p>Pick a few places and the planner does the rest: the order, the drives and the timing.</p>
          <div className="hero-actions">
            <Link className="btn primary" to="/plan">Start planning</Link>
            {!user && <Link className="btn glass" to="/register">Create a free account</Link>}
          </div>
        </div>
      </div>
    </section>
  );
}
