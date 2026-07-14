# AgentX

A cross-platform TUI for an AI agent terminal, built with the same stack as
Claude Code: **Bun + TypeScript + Ink (React for the terminal)**.

## Requirements

- [Bun](https://bun.sh) 1.3+ on your PATH.

## Develop

```bash
bun install
bun run dev        # renders the intro page (press any key to exit)
```

## Make the `agentx` command available (dev)

```bash
bun link           # registers `agentx` -> src/cli.tsx on PATH
agentx             # shows the intro page
```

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
  cli.tsx            entry point: renders <App/>
  App.tsx            top-level component
  components/Intro.tsx   intro page (logo + slogan + version)
  logo.ts            generated ASCII logo constant
  version.ts         generated version constant
scripts/build.ts     bun build --compile for all platforms
```
