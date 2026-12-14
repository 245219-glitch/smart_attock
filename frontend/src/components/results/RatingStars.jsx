import { useState } from "react";
import { Icons } from "../common/Icons";

export default function RatingStars({ onRate }) {
  const [hover, setHover] = useState(0);
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  if (done) return <p className="thanks">Thanks! Ratings are stored as real training data for the model.</p>;
  return (
    <div className="rating">
      <span>How good is this plan?</span>
      <div onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  className={n <= (hover || value) ? "on" : ""} onMouseEnter={() => setHover(n)}
                  onClick={async () => { setValue(n); await onRate(n); setDone(true); }}>
            <Icons.star width="22" height="22" />
          </button>
        ))}
      </div>
    </div>
  );
}
