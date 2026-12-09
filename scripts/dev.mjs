import { spawn } from "node:child_process";

// Onlook starts the app with `pnpm dev -- --port <n> --hostname 0.0.0.0`.
// pnpm forwards the literal `--`, and `next dev` then treats `--port` as a
// project directory. Normalize those flags before calling Next.
const args = process.argv.slice(2);
const nextArgs = ["dev"];

for (let i = 0; i < args.length; i++) {
  const arg = args[i];

  if (arg === "--") continue;

  if (arg === "--port" || arg === "-p") {
    nextArgs.push("-p", args[++i]);
    continue;
  }

  if (arg === "--hostname" || arg === "-H") {
    nextArgs.push("-H", args[++i]);
    continue;
  }

  nextArgs.push(arg);
}

const child = spawn("next", nextArgs, { stdio: "inherit", shell: true });

child.on("exit", (code) => process.exit(code ?? 1));
child.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
