<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

## Component workflow

Components arrive as a reference example, then become project code.

Run the `component-import` skill for an imported reference, and query the effects ledger (`docs/effects/EFFECTS.md`) before designing a new Component: compose from effects the project already knows.

1. Put the reference under `components_examples/<name>/`, with the HTML and any image.
2. Analyse before coding. Say what transfers and what does not. Watch for hardcoded colours, fixed radii, third-party fonts, cursor-only interactions, missing `prefers-reduced-motion`, and markup that breaks the page.
3. Implement under `src/components/ui/`. Style with utilities in the markup, per `docs/adr/0002-utilitarios-em-vez-de-classes-de-componente.md`. Values that repeat become Design Tokens in `src/app/globals.css` and `tailwind.config.ts`.
4. Verify in the Onlook Frame through the `onlook` MCP server: `evaluate_in_frame` for computed styles, `capture_frame` for the look.
5. Record deviations from the reference in the commit message or in `.scratch/`.

## Working with Onlook

- The Onlook worktree is a copy. Publish and rebase it with `pnpm worktree:sync`, which refuses a dirty worktree before touching it. It pushes `main`, rebases, and installs. See `.scratch/onlook-integracao/findings.md` F10 and F13.
- After any commit that changes `package.json` or `pnpm-lock.yaml`, run `pnpm install --frozen-lockfile` in the worktree. Pass `--store-dir "C:\.pnpm-store\v11"` there: the default store lives on `D:` and the worktree on `C:`, so without it the install recreates `node_modules` and breaks the running dev server.
- Before rewriting a file the canvas may have edited, check the worktree for pending changes.
- `design/` is generated. Change `globals.css` or `src/components/ui`, then run `pnpm design:export` and commit the artifacts. `pnpm design:check` fails when they are stale.
- `pnpm check:motion` drives headless Chromium through the DevTools protocol to verify reduced motion and the `content-visibility` pause, which the Frame cannot emulate.
- `pnpm check:gpu` does the same for the GPU cost of the glass and the particles, which the renderer trace does not see. It needs a real GPU and refuses to measure a SwiftShader fallback.
- Onlook has no component panel. Components enter the design through page code.
