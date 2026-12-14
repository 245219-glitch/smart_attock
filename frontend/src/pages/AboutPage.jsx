import HowItWorks from "../components/about/HowItWorks";
import PageHeader from "../components/layout/PageHeader";
import { useSetup } from "../context/SetupContext";

const FACTS = [
  ["Route search", "BFS, DFS, uniform-cost, greedy best-first and A*, written from scratch on one graph-search loop."],
  ["Heuristic", "Straight-line distance. Checked against exact costs for all 1,560 node pairs: it never overestimates."],
  ["Obstacles", "Any road can be closed. When a place is cut off, every algorithm answers “no path” instead of failing."],
  ["Competing goals", "Fastest or shortest drives, the interest score of the day, and opening hours with a drive home."],
  ["Stop ordering", "Exact branch and bound, compared with greedy, simulated annealing and a genetic algorithm."],
  ["Testing", "Over 100 automated tests and a benchmark report for every algorithm."],
];

export default function AboutPage() {
  const { setup } = useSetup();
  return (
    <>
      <PageHeader eyebrow="How it works" title="Inside the planner">
        How a request becomes a plan, which algorithms are involved, and how each claim is checked.
      </PageHeader>
      <div className="page-body">
        <ul className="fact-grid">
          {FACTS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
        </ul>
      </div>
      <HowItWorks model={setup?.model} />
    </>
  );
}
