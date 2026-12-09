// Publishes main and moves the Onlook worktree to it without stepping on the
// canvas. The worktree is where the canvas writes, so a rebase over pending
// canvas edits is how work gets lost. This refuses to touch a dirty worktree.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultWorktree =
  "C:\\Users\\Corujão\\AppData\\Roaming\\Onlook Studio\\workspaces\\github-com-coruja-1-onlook-testes\\teal-merlin";
const worktree = process.env.ONLOOK_WORKTREE ?? defaultWorktree;
const store = process.env.PNPM_STORE_DIR ?? "C:\\.pnpm-store\\v11";

function git(args, cwd) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });

  if (result.error) {
    throw new Error(result.error.message);
  }

  if (result.status !== 0) {
    const output = `${result.stdout}${result.stderr}`.trim();
    throw new Error(output || `git ${args.join(" ")} failed`);
  }

  return result.stdout.trim();
}

function status(cwd) {
  return git(["status", "--porcelain"], cwd);
}

function main() {
  if (!fs.existsSync(path.join(worktree, ".git"))) {
    throw new Error(`no worktree at ${worktree}; set ONLOOK_WORKTREE`);
  }

  const mainChanges = status(root);
  if (mainChanges) {
    console.error("main has uncommitted changes. Commit them first:\n");
    console.error(mainChanges);
    process.exit(1);
  }

  const canvasChanges = status(worktree);
  if (canvasChanges) {
    console.error(
      "the canvas has pending changes. A rebase would rewrite that work.\n" +
        "Commit or discard it in the worktree, then run this again:\n",
    );
    console.error(canvasChanges);
    process.exit(1);
  }

  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], worktree);
  console.log(`publishing main...`);
  git(["push", "origin", "main"], root);
  console.log(`rebasing ${branch} onto main...`);
  git(["rebase", "main"], worktree);

  console.log(`installing from the shared store...`);
  const install = spawnSync(
    "pnpm",
    ["install", "--frozen-lockfile", "--store-dir", store],
    { cwd: worktree, stdio: "inherit", shell: true },
  );

  if (install.status !== 0) {
    throw new Error("pnpm install failed in the worktree");
  }

  console.log(
    "worktree ready. If the dev server was running during the install, restart it: pnpm dev -- --port 3000 --hostname 0.0.0.0",
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
