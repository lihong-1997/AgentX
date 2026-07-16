import StatsView from "./components/stats/StatsView";

/**
 * Root component for the interactive dashboard.
 *
 * Layout (logo + token-stats function area) is owned by `StatsView`: the
 * logo banner sits beside the Overview panel on wide terminals and stacks
 * above the dashboard on narrow ones.
 */
export default function App() {
  return <StatsView />;
}