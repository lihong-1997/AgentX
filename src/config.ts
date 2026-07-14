import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { homedir, hostname } from "node:os";
import { randomUUID } from "node:crypto";

/** Resolve the AgentX config directory (~/.agentx). */
export function agentxHome(): string {
  return process.env.AGENTX_HOME || join(homedir(), ".agentx");
}

export interface MachineConfig {
  machineId: string;
  machineName: string;
}

const CONFIG_FILE = "config.json";

function configPath(): string {
  return join(agentxHome(), CONFIG_FILE);
}

/** Read a JSON file, returning null if missing or malformed. */
function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf-8")) as T;
  } catch {
    return null;
  }
}

/** Write JSON with 0600 permissions (best-effort on Windows). */
function writeJson(path: string, data: unknown): void {
  writeFileSync(path, JSON.stringify(data, null, 2), { mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    // chmod may be a no-op on Windows; ignore.
  }
}

/**
 * Load (or create on first call) this machine's identity config.
 * The machineId is a stable UUID; machineName defaults to the hostname.
 */
export function getMachineConfig(): MachineConfig {
  const home = agentxHome();
  if (!existsSync(home)) mkdirSync(home, { recursive: true });

  const path = configPath();
  let cfg = readJson<MachineConfig>(path);
  if (cfg && cfg.machineId && cfg.machineName) return cfg;

  cfg = {
    machineId: randomUUID(),
    machineName: hostname() || "unknown",
  };
  writeJson(path, cfg);
  return cfg;
}

/** Persist a new machine display name. */
export function setMachineName(name: string): MachineConfig {
  const home = agentxHome();
  if (!existsSync(home)) mkdirSync(home, { recursive: true });
  const existing = getMachineConfig();
  const cfg = { ...existing, machineName: name };
  writeJson(configPath(), cfg);
  return cfg;
}
