export default function Hero({ placeCount, roadCount }) {
  return (
    <section className="hero" id="top">
      <svg className="water" viewBox="0 0 1440 820" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <filter id="blend" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="26" /></filter>
          <linearGradient id="scrim" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#0B2530" stopOpacity=".88" />
            <stop offset=".5" stopColor="#0B2530" stopOpacity=".18" />
            <stop offset="1" stopColor="#0B2530" stopOpacity=".30" />
          </linearGradient>
          <linearGradient id="indusG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#76843F" /><stop offset="1" stopColor="#4E5B2B" /></linearGradient>
          <linearGradient id="kabulG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2C86C0" /><stop offset="1" stopColor="#17598A" /></linearGradient>
          <radialGradient id="sun" cx=".8" cy=".08" r=".6"><stop offset="0" stopColor="#FFD98A" stopOpacity=".55" /><stop offset="1" stopColor="#FFD98A" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1440" height="820" fill="url(#indusG)" />
        <path fill="url(#kabulG)" d="M 820,0 C 740,120 900,230 820,350 C 740,470 910,570 840,690 C 800,760 830,790 820,820 L 1440,820 L 1440,0 Z" />
        <path d="M 820,0 C 740,120 900,230 820,350 C 740,470 910,570 840,690 C 800,760 830,790 820,820" fill="none" stroke="#3E8574" strokeWidth="56" opacity=".8" filter="url(#blend)" />
        <g className="flow flow-indus" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round">
          <path d="M 640,0 C 560,120 720,230 640,350 C 560,470 730,570 660,690 C 620,760 650,790 640,820" />
          <path d="M 480,0 C 400,120 560,230 480,350 C 400,470 570,570 500,690 C 460,760 490,790 480,820" />
          <path d="M 320,0 C 240,120 400,230 320,350 C 240,470 410,570 340,690 C 300,760 330,790 320,820" />
          <path d="M 160,0 C 80,120 240,230 160,350 C 80,470 250,570 180,690 C 140,760 170,790 160,820" />
        </g>
        <g className="flow flow-kabul" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2" strokeLinecap="round">
          <path d="M 1000,0 C 920,120 1080,230 1000,350 C 920,470 1090,570 1020,690 C 980,760 1010,790 1000,820" />
          <path d="M 1180,0 C 1100,120 1260,230 1180,350 C 1100,470 1270,570 1200,690 C 1160,760 1190,790 1180,820" />
          <path d="M 1360,0 C 1280,120 1440,230 1360,350 C 1280,470 1450,570 1380,690 C 1340,760 1370,790 1360,820" />
        </g>
        <rect width="1440" height="820" fill="url(#sun)" />
        <rect width="1440" height="820" fill="url(#scrim)" />
      </svg>

      <svg className="fort" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="merlon" width="60" height="120" patternUnits="userSpaceOnUse"><path d="M0 120 V44 H8 V28 H52 V44 H60 V120 Z" fill="#F7FAF9" /></pattern></defs>
        <rect width="1440" height="120" fill="url(#merlon)" />
        <path d="M0 120 V80 H1440 V120 Z" fill="#F7FAF9" />
      </svg>

      <div className="hero-inner">
        <p className="pill"><span className="dot" />Smart Tourism · Attock, Taxila and Islamabad</p>
        <h1>Plan your day out before you leave home.</h1>
        <p className="lead">
          Pick the places, set your hours and tell us what you enjoy. Smart Tourism searches the road graph for
          the fastest or shortest drives, works around closed roads and checks that each stop is open when you arrive.
        </p>
        <div className="hero-actions">
          <a className="btn primary" href="#plan">Plan my trip</a>
          <a className="btn glass" href="#how">See how it works</a>
        </div>
        <dl className="hero-facts">
          <div><dt>{placeCount || "24"}</dt><dd>places from Attock to Islamabad</dd></div>
          <div><dt>{roadCount || "57"}</dt><dd>roads in the search graph</dd></div>
          <div><dt>5</dt><dd>search algorithms to compare</dd></div>
                  </dl>
      </div>
      <p className="hero-note">The clear Kabul River meets the silty Indus near Attock Khurd. For a stretch, the two colours run side by side.</p>
    </section>
  );
}
