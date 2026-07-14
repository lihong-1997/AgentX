# AgentX

A cross-platform TUI for an AI agent terminal, built with the same stack as
Claude Code: **Bun + TypeScript + Ink (React for the terminal)**.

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

## Token Usage Statistics

`agentx stats` displays a dashboard of token consumption across **Codex** and
**Claude Code**, including:

- **Overall overview** — per-tool totals (input / cached / output) with bar
  charts and a grand total.
- **Per-project breakdown** — each project's token usage, session count, and
  last-active timestamp.

### Data sources

| Tool        | Primary source                                      | Detail source                          |
|-------------|-----------------------------------------------------|----------------------------------------|
| Codex       | `~/.codex/state_*.sqlite` → `threads` table         | `~/.codex/sessions/**/*.jsonl`         |
| Claude Code | `~/.claude/projects/<encoded-path>/*.jsonl`         | same files                             |

Both collectors are read-only and run in parallel. If a tool is not installed,
its section simply shows "(not detected)".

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
  cli.tsx                 entry point: `agentx` or `agentx stats`
  App.tsx                 top-level component (intro page)
  components/
    Intro.tsx             intro page (logo + slogan + version)
    stats/
      StatsView.tsx       token stats dashboard (loading + layout)
      OverviewPanel.tsx   per-tool totals with bar charts
      ProjectTable.tsx    per-project breakdown table
      Bar.tsx             reusable horizontal bar chart
  stats/
    types.ts              unified TokenUsage / SessionStat / OverviewStat
    format.ts             number / token / date formatting helpers
    codex.ts              Codex collector (SQLite + JSONL)
    claude.ts             Claude Code collector (JSONL)
    aggregator.ts         merges both sources, groups by project
  logo.ts                 generated ASCII logo constant
  version.ts              generated version constant
scripts/build.ts          bun build --compile for all platforms
```
