# AgentX

A cross-platform TUI for an AI agent terminal, built with the same stack as
Claude Code: **Bun + TypeScript + Ink (React for the terminal)**.

AgentX reads token usage from local Codex and Claude Code installations, and
optionally **syncs usage across all your machines** via Supabase so the
dashboard shows every computer's consumption in one place.

## Requirements

- [Bun](https://bun.sh) 1.3+ on your PATH.

## Develop

```bash
bun install
bun run dev        # renders the intro page (press any key to exit)
bun run dev stats  # shows token usage statistics
```

## Make the `agentx` command available (dev)

```bash
bun link           # registers `agentx` -> src/cli.tsx on PATH
agentx             # shows the intro page
agentx stats       # shows token usage statistics
```

## Commands

| Command | Description |
|---------|-------------|
| `agentx` | Intro page. |
| `agentx stats` | Token usage dashboard (local + synced machines). |
| `agentx login` | Sign in with GitHub (OAuth via Supabase). |
| `agentx logout` | Sign out and clear local credentials. |
| `agentx machine [name]` | Show or set this machine's display name. |
| `agentx sync` | Upload this machine's usage to Supabase. |

## Token Usage Statistics

`agentx stats` displays a dashboard of token consumption across **Codex** and
**Claude Code**, including:

- **By Machine** - per-device totals (only shown when multiple machines sync).
- **Overview** - per-tool totals (input / cached / output) with bar charts and a
  grand total.
- **Per-project breakdown** - each project's token usage, session count, and
  last-active timestamp.

When not logged in (or Supabase is unreachable), the dashboard falls back to
local-only mode and the header shows `local only`.

### Data sources

| Tool        | Primary source                                      | Detail source                          |
|-------------|-----------------------------------------------------|----------------------------------------|
| Codex       | `~/.codex/state_*.sqlite` -> `threads` table         | `~/.codex/sessions/**/*.jsonl`         |
| Claude Code | `~/.claude/projects/<encoded-path>/*.jsonl`         | same files                             |

Both collectors are read-only and run in parallel. If a tool is not installed,
its section simply shows "(not detected)".

## Multi-Machine Sync (optional)

AgentX can aggregate usage across every computer you own. Each machine logs in
with GitHub and uploads its usage to a shared Supabase project; the dashboard
then pulls everyone's data and adds a per-machine view. No backend server code
to write or host - it runs entirely on Supabase's free tier.

### One-time setup

1. **Create a Supabase project** (free) at <https://supabase.com>.
2. **Create a GitHub OAuth App**: GitHub -> Settings -> Developer settings ->
   OAuth Apps. Set the *Authorization callback URL* to
   `https://<your-project>.supabase.co/auth/v1/callback`.
3. **Enable GitHub in Supabase**: Dashboard -> Authentication -> Providers ->
   GitHub, paste the OAuth App's Client ID and Secret.
4. **Allow the CLI callback**: Dashboard -> Authentication -> URL Configuration
   -> add `http://localhost:4319/callback` to *Redirect URLs*.
5. **Create the schema**: Dashboard -> SQL Editor -> run
   [`src/supabase/schema.sql`](src/supabase/schema.sql) (creates the `machines`
   and `sessions` tables with row-level security).
6. **Configure the client** (optional): the project URL and anon key are baked
   into [`src/supabase.config.ts`](src/supabase.config.ts), so it works out of
   the box with no env vars. The anon key is public; data is isolated per user
   by RLS. To point at a different project without rebuilding, override with:
   ```bash
   export AGENTX_SUPABASE_URL="https://<your-project>.supabase.co"
   export AGENTX_SUPABASE_ANON_KEY="<your-anon-key>"
   ```

### Per machine

```bash
agentx machine my-laptop   # give this machine a friendly name (optional)
agentx login               # sign in with GitHub
agentx sync                # upload this machine's usage
agentx stats               # see usage from ALL your machines
```

`agentx sync` is idempotent (safe to re-run). To keep data fresh automatically,
schedule it with cron / systemd / Windows Task Scheduler, e.g.:

```bash
# crontab - run every hour
0 * * * * /usr/local/bin/agentx sync >> /tmp/agentx-sync.log 2>&1
```

### How it works

- **Auth**: the CLI uses Supabase's GitHub OAuth (PKCE flow) via a local
  callback on port 4319. OAuth credentials live only in Supabase; the CLI binary
  contains no secrets.
- **Storage**: each session record is upserted into the `sessions` table,
  deduplicated by `(user_id, tool, session_id)`. Row-level security ensures each
  user only ever sees their own data.
- **Dashboard**: `agentx stats` fetches all of the current user's sessions,
  merges in the freshest local data, and aggregates by machine / tool / project.

## Build native binaries (Claude Code-style standalone executables)

```bash
bun run build      # cross-compiles all platforms into dist/
./dist/agentx.exe  # run the Windows build directly
```

Targets: `bun-windows-x64`, `bun-windows-arm64`, `bun-darwin-x64`,
`bun-darwin-arm64`, `bun-linux-x64`, `bun-linux-arm64`.

## Project layout

```
src/
  cli.tsx                 entry point: dispatches subcommands
  App.tsx                 top-level component (intro page)
  config.ts               local machine identity (~/.agentx/config.json)
  auth/
    login.ts              GitHub OAuth (PKCE) login / logout flow
  supabase/
    client.ts             Supabase client + file-based session storage
    schema.sql            Postgres tables + RLS policies
  sync/
    sync.ts               upload local stats to Supabase (upsert)
    fetch.ts              fetch all of the user's remote sessions
    merge.ts              dedupe local + remote sessions
  components/
    Intro.tsx             intro page (logo + slogan + version)
    stats/
      StatsView.tsx       token stats dashboard (loading + layout)
      MachinePanel.tsx    per-machine totals with bar charts
      OverviewPanel.tsx   per-tool totals with bar charts
      ProjectTable.tsx    per-project breakdown table
      Bar.tsx             reusable horizontal bar chart
  stats/
    types.ts              unified TokenUsage / SessionStat / OverviewStat
    format.ts             number / token / date formatting helpers
    codex.ts              Codex collector (SQLite + JSONL)
    claude.ts             Claude Code collector (JSONL)
    aggregator.ts         aggregates sessions by machine / tool / project
  logo.ts                 generated ASCII logo constant
  version.ts              generated version constant
scripts/build.ts          bun build --compile for all platforms
```
