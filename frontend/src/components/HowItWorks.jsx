export default function HowItWorks() {
  return (
    <section className="how" id="how">
      <div className="how-inner">
        <div className="how-head">
          <h2>How Smart Attock decides</h2>
          <svg className="graph" viewBox="0 0 360 200" role="img" aria-label="A small road graph with the quickest route highlighted">
            <g stroke="rgba(255,255,255,.28)" strokeWidth="2" fill="none">
              <path d="M30 150 L110 60" /><path d="M30 150 L120 160" /><path d="M110 60 L200 90" />
              <path d="M120 160 L200 90" /><path d="M120 160 L230 170" /><path d="M200 90 L290 40" />
              <path d="M200 90 L310 120" /><path d="M230 170 L310 120" />
            </g>
            <path className="route" d="M30 150 L120 160 L200 90 L310 120" fill="none" stroke="#F0A21A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <g fill="#0B2530" stroke="#fff" strokeWidth="2">
              <circle cx="110" cy="60" r="8" /><circle cx="120" cy="160" r="8" /><circle cx="200" cy="90" r="8" />
              <circle cx="230" cy="170" r="8" /><circle cx="290" cy="40" r="8" />
            </g>
            <circle cx="30" cy="150" r="11" fill="#F0A21A" stroke="#fff" strokeWidth="2" />
            <circle cx="310" cy="120" r="11" fill="#1E6AA0" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>
        <ol className="how-grid">
          <li><span className="step">1</span><h3>Roads become a graph</h3>
            <p>Attractions, starting points and road junctions are nodes. Each road between them has a travel time in minutes, stored in the database.</p></li>
          <li><span className="step">2</span><h3>A* finds each drive</h3>
            <p>For every leg, A* weighs the minutes already driven against a straight-line estimate of what is left. It never overestimates, so the route it returns is the quickest one in the dataset.</p></li>
          <li><span className="step">3</span><h3>Opening hours decide the order</h3>
            <p>We try every visiting order, check each arrival against the opening and closing times, and keep the order that fits the most of what you enjoy in the least time.</p></li>
        </ol>
        <p className="fine">This is a prototype. Opening hours, road times and coordinates in the project dataset are approximate. Check them locally before you travel, and note that some sites, such as Attock Fort, may have limited public access.</p>
      </div>
    </section>
  );
}
