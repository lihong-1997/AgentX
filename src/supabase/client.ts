import { createClient, type SupabaseClient, type Session } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { agentxHome } from "../config";
import { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY } from "../supabase.config";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** Local callback port for the OAuth PKCE flow (must be in Supabase Redirect URLs). */
export const OAUTH_CALLBACK_PORT = 4319;
export const OAUTH_CALLBACK_PATH = "/callback";
export const OAUTH_REDIRECT_URL = `http://localhost:${OAUTH_CALLBACK_PORT}${OAUTH_CALLBACK_PATH}`;

/** Resolve Supabase connection config from environment, or null if unset. */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.AGENTX_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.AGENTX_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

const AUTH_FILE = "auth.json";
const STORAGE_KEY = "agentx-auth-session";

/**
 * Synchronous key-value storage backed by ~/.agentx/auth.json, used by the
 * Supabase auth client to persist the session (incl. refresh token) across
 * CLI invocations. The auth storage API is synchronous, so we use sync fs.
 */
class FileStorage {
  private path: string;

  constructor() {
    const home = agentxHome();
    if (!existsSync(home)) mkdirSync(home, { recursive: true });
    this.path = join(home, AUTH_FILE);
  }

  private readAll(): Record<string, string> {
    if (!existsSync(this.path)) return {};
    try {
      return JSON.parse(readFileSync(this.path, "utf-8")) as Record<string, string>;
    } catch {
      return {};
    }
  }

  private writeAll(data: Record<string, string>): void {
    writeFileSync(this.path, JSON.stringify(data, null, 2), { mode: 0o600 });
    try {
      chmodSync(this.path, 0o600);
    } catch {
      // no-op on Windows
    }
  }

  getItem(key: string): string | null {
    return this.readAll()[key] ?? null;
  }

  setItem(key: string, value: string): void {
    const all = this.readAll();
    all[key] = value;
    this.writeAll(all);
  }

  removeItem(key: string): void {
    const all = this.readAll();
    delete all[key];
    this.writeAll(all);
  }
}

let cached: SupabaseClient | null = null;

/**
 * Create (once) the Supabase client with PKCE auth + file storage.
 * Returns null when Supabase env config is missing, so callers can fall
 * back to local-only mode.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cached) return cached;
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  cached = createClient(cfg.url, cfg.anonKey, {
    auth: {
      flowType: "pkce",
      storage: new FileStorage(),
      storageKey: STORAGE_KEY,
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return cached;
}

/**
 * Return a valid (non-expired) session, refreshing via the refresh token
 * when necessary. Returns null if not logged in.
 */
export async function getValidSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data } = await client.auth.getSession();
  let session = data.session;
  if (!session) return null;

  const expiresAt = session.expires_at ?? 0;
  if (expiresAt - 60 < Date.now() / 1000) {
    const { data: refreshed, error } = await client.auth.refreshSession();
    if (error || !refreshed.session) return null;
    session = refreshed.session;
  }
  return session;
}

/** Whether a logged-in session exists locally (does not validate it). */
export function hasLocalSession(): boolean {
  const client = getSupabaseClient();
  if (!client) return false;
  const storage = new FileStorage();
  return storage.getItem(STORAGE_KEY) !== null;
}

/** Clear the persisted session (logout). */
export function clearLocalSession(): void {
  const storage = new FileStorage();
  storage.removeItem(STORAGE_KEY);
}

/** Best-effort display info for the logged-in user. */
export async function getCurrentUser(): Promise<{
  email: string;
  name: string;
} | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const session = await getValidSession();
  if (!session) return null;
  const u = session.user;
  if (!u) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    (meta.name as string) ||
    (meta.full_name as string) ||
    (meta.user_name as string) ||
    (u.email ?? "user");
  return { email: u.email ?? "", name };
}
