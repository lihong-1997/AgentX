#!/usr/bin/env bun
import { render } from "ink";
import App from "./App";

const command = process.argv[2];

if (command === "stats") {
  const { default: StatsView } = await import("./components/stats/StatsView");
  const instance = render(<StatsView />);
  await instance.waitUntilExit();
} else {
  const instance = render(<App />);
  await instance.waitUntilExit();
}
