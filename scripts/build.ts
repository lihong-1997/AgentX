import {mkdirSync, existsSync, statSync} from "node:fs";

const entrypoint = "src/cli.tsx";
mkdirSync("dist", {recursive: true});

const targets = [
  {target: "bun-windows-x64", outfile: "dist/agentx.exe"},
  {target: "bun-darwin-arm64", outfile: "dist/agentx-darwin-arm64"},
  {target: "bun-darwin-x64", outfile: "dist/agentx-darwin-x64"},
  {target: "bun-linux-x64", outfile: "dist/agentx-linux-x64"},
  {target: "bun-linux-arm64", outfile: "dist/agentx-linux-arm64"},
  {target: "bun-windows-arm64", outfile: "dist/agentx-windows-arm64.exe"},
] as const;

let ok = 0;
let failed = 0;

for (const {target, outfile} of targets) {
  process.stdout.write(`Building ${target} ... `);
  try {
    const result = await Bun.build({
      entrypoints: [entrypoint],
      compile: {target, outfile},
      minify: true,
    });
    if (!result.success) {
      throw new Error(result.logs.map(l => String(l)).join("\n"));
    }
    const size = existsSync(outfile) ? statSync(outfile).size : 0;
    process.stdout.write(`OK (${(size / 1048576).toFixed(1)} MB)\n`);
    ok++;
  } catch (err) {
    process.stdout.write(`SKIPPED (${String(err).split("\n")[0]})\n`);
    failed++;
  }
}

console.log(`\n=> ${ok} built, ${failed} skipped. Output in dist/`);
if (ok === 0) process.exit(1);
