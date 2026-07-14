/**
 * Default Supabase project connection for AgentX.
 *
 * The anon key is PUBLIC by design (like Firebase's API key) and is safe to
 * ship inside the binary. Access control is enforced by Postgres Row-Level
 * Security: every row is scoped to `user_id = auth.uid()`, so a holder of this
 * key can only ever read/write their own data. Identity comes from the GitHub
 * OAuth login, not from this key.
 *
 * These values are used automatically. To point at a different project without
 * rebuilding, override with the AGENTX_SUPABASE_URL / AGENTX_SUPABASE_ANON_KEY
 * environment variables.
 */
export const DEFAULT_SUPABASE_URL =
  "https://mnykfwvadzaaurekenpu.supabase.co";

export const DEFAULT_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ueWtmd3ZhZHphYXVyZWtlbnB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwMTI4NzAsImV4cCI6MjA5OTU4ODg3MH0.G6ztaqK5rCsj_KJlaCq7Br1dSlL_zFBoFdXRJgtF4Qw";
