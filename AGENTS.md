# Repository Guidelines

Contributor guide for **AgentX**, a cross-platform TUI for an AI agent terminal built with Bun + TypeScript + Ink (React for the terminal).

## Project Structure & Module Organization

Source lives under `src/`:

- `cli.tsx` - entry point; dispatches subcommands (`stats`, `login`, `sync`, `machine`).
- `components/` - Ink/React UI, including `components/stats/` dashboard panels and reusable `Bar.tsx`.
- `stats/` - Codex (`codex.ts`) and Claude Code (`claude.ts`) collectors, plus `aggregator.ts`, `types.ts`, `format.ts`.
- `sync/` - Supabase upload/fetch/merge (`sync.ts`, `fetch.ts`, `merge.ts`).
- `auth/login.ts`, `supabase/` - GitHub OAuth (PKCE) client and Postgres schema (`schema.sql`).
- `config.ts` - local machine identity at `~/.agentx/config.json`.

`scripts/build.ts` cross-compiles standalone binaries into `dist/`. There are no separate test or asset directories.

## Build, Test, and Development Commands

| Command | Purpose |
|---------|---------|
| `bun install` | Install dependencies. |
| `bun run dev [subcommand]` | Run the TUI locally (e.g. `bun run dev stats`). |
| `bun run build` | Cross-compile standalone binaries into `dist/` for all six targets. |
| `bun run typecheck` | Type-check with `tsc --noEmit` (strict). |

Use `bun link` to expose the `agentx` command on PATH during development.

## Coding Style & Naming Conventions

- 2-space indent, double-quoted strings, semicolons required.
- `camelCase` for functions/variables; `PascalCase` for components, interfaces, and types.
- ESM only; import Node built-ins via the `node:` protocol.
- Strict TypeScript with explicit interfaces and JSDoc on public exports.
- LF enforced by `.gitattributes` (`.bat`/`.cmd` stay CRLF).
- No ESLint/Prettier is configured - match surrounding code and keep `typecheck` clean.

## React Code Review (vercel-react-best-practices skill)

AgentX renders its UI with **Ink** (React for the terminal), so any change touching `src/App.tsx`, `src/cli.tsx`, or `src/components/**` is React code. Before opening a PR for such changes, run the local [`vercel-react-best-practices`](.agents/skills/vercel-react-best-practices/SKILL.md) skill against the modified files and fix any violations.

The skill defines 70 rules across 8 impact-prioritized categories (prefixed `async-`, `bundle-`, `server-`, `client-`, `rerender-`, `rendering-`, `js-`, `advanced-`). For an Ink/TUI app the most relevant are:

- `async-*` - parallelize independent async work with `Promise.all()` (the stats collectors already do this).
- `rerender-*` - avoid defining components inside components, memoize expensive work, use functional `setState` and stable callbacks.
- `js-*` - use `Map`/`Set` for repeated lookups, return early, and combine iterations.

Next.js/RSC/SSR-specific rules (`server-*`, hydration) do not apply here and can be skipped. Read individual rule details from `rules/<rule>.md` in the skill folder.

## Testing Guidelines

No test suite exists yet. When adding tests, use Bun's built-in runner (`bun test`) with `*.test.ts` files beside the module under test. Name tests descriptively and keep collectors pure and injectable so they can be exercised without touching live `~/.codex` or `~/.claude` data.

## Commit & Pull Request Guidelines

- Follow **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`), e.g. `feat: add token usage stats dashboard`.
- Keep commits focused; write summaries in the imperative mood.
- PRs target `main`: describe what and why, link related issues, and confirm `bun run typecheck` passes. Attach a terminal screenshot for UI changes.

## Security & Configuration

- The Supabase URL and anon key are committed in `src/supabase.config.ts` - the anon key is public by design; row-level security isolates data per user. Override per environment with `AGENTX_SUPABASE_URL` and `AGENTX_SUPABASE_ANON_KEY`.
- Local config and credentials live in `~/.agentx` (relocate via `AGENTX_HOME`), written with `0600` permissions. Never commit personal tokens or `~/.codex`/`~/.claude` session data.
