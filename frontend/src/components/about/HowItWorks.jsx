import ModelCard from "./ModelCard";

export default function HowItWorks({ model }) {
  return (
    <section className="how">
      <div className="how-inner">
        <div className="how-head">
          <h2>From request to plan in three steps</h2>
          <svg className="graph" viewBox="0 0 360 200" role="img" aria-label="A small road graph with a closed road and the cheapest route highlighted">
            <g stroke="rgba(255,255,255,.28)" strokeWidth="2" fill="none">
              <path d="M30 150 L110 60" /><path d="M30 150 L120 160" /><path d="M110 60 L200 90" />
              <path d="M120 160 L230 170" /><path d="M200 90 L290 40" />
              <path d="M200 90 L310 120" /><path d="M230 170 L310 120" />
            </g>
            <path d="M120 160 L200 90" stroke="#E4685A" strokeWidth="3" strokeDasharray="5 6" fill="none" />
            <path className="route" d="M30 150 L110 60 L200 90 L310 120" fill="none" stroke="#F0A21A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <g fill="#0B2530" stroke="#fff" strokeWidth="2">
              <circle cx="110" cy="60" r="8" /><circle cx="120" cy="160" r="8" /><circle cx="200" cy="90" r="8" />
              <circle cx="230" cy="170" r="8" /><circle cx="290" cy="40" r="8" />
            </g>
            <circle cx="30" cy="150" r="11" fill="#F0A21A" stroke="#fff" strokeWidth="2" />
            <circle cx="310" cy="120" r="11" fill="#1E6AA0" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>
        <ol className="how-grid">
          <li><span className="step">1</span><h3>Roads become a weighted graph</h3>
            <p>Places, starting points and junctions are 40 nodes; 57 roads carry both drive minutes and km.
              You choose which to minimise, and any road can be closed as an obstacle.</p></li>
          <li><span className="step">2</span><h3>Search finds each drive</h3>
            <p>A* adds the cost so far to a straight-line estimate of what is left. The estimate is checked against
              exact costs for every pair of nodes and never overestimates, so A* returns the cheapest route. BFS,
              DFS, uniform-cost and greedy search can be chosen to compare.</p></li>
          <li><span className="step">3</span><h3>Opening hours decide the order</h3>
            <p>Choosing the order is a second search. Branch and bound tries visiting orders with pruning and proves
              the best plan; greedy, simulated annealing and a genetic algorithm are there to compare. A stop is kept
              only if it is open on arrival and still leaves time to get home.</p></li>
        </ol>
        <ModelCard model={model} />
        <p className="fine">This is a prototype. Coordinates, opening hours and road times in the dataset are approximate
          estimates. Check them locally before you travel; some sites, such as Attock Fort and Tarbela Dam, may need
          permission to visit.</p>
      </div>
    </section>
  );
}
