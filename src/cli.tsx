#!/usr/bin/env bun
import { render } from "ink";
import App from "./App";

const command = process.argv[2];
const arg = process.argv[3];

if (command === "login") {
  const { doLogin } = await import("./auth/login");
  const result = await doLogin();
  if (result.success) {
    console.log(
      `\nLogged in as ${result.name}${result.email ? ` <${result.email}>` : ""}`
    );
    process.exit(0);
  } else {
    console.error(`\nLogin failed: ${result.error}`);
    process.exit(1);
  }
} else if (command === "logout") {
  const { doLogout } = await import("./auth/login");
  const result = await doLogout();
  if (result.success) {
    console.log("Logged out.");
    process.exit(0);
  } else {
    console.error(`Logout failed: ${result.error}`);
    process.exit(1);
  }
} else if (command === "machine") {
  if (!arg) {
    const { getMachineConfig } = await import("./config");
    const cfg = getMachineConfig();
    console.log(`Machine name: ${cfg.machineName}`);
    console.log(`Machine ID:   ${cfg.machineId}`);
    console.log(`Set a new name with: agentx machine <name>`);
  } else {
    const { setMachineName } = await import("./config");
    const cfg = setMachineName(arg);
    console.log(`Machine name set to: ${cfg.machineName}`);
  }
  process.exit(0);
} else if (command === "sync") {
  const { syncStats } = await import("./sync/sync");
  try {
    const result = await syncStats();
    console.log(
      `Synced ${result.synced} session${result.synced !== 1 ? "s" : ""} from "${result.machine}".`
    );
    process.exit(0);
  } catch (e) {
    console.error(`Sync failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
} else {
  // `agentx` (no subcommand) and `agentx stats` both launch the interactive
  // dashboard: logo banner on top, token-stats function area below.  Any
  // unrecognized argument also falls through to the dashboard.
  const instance = render(<App />);
  await instance.waitUntilExit();
  process.exit(0);
}