---
name: component-import
description: |
  Import a CodePen/demo/blog HTML+CSS reference and rebuild it as a project Component.
  Trigger for: "codepen", "dribbble/shot to component", "recreate this effect", "reference html/css",
  "import this component", "rebuild this demo", or any URL/file with reference markup + styles.
  Produces: condensed briefing, reusable effect concepts, faithful-but-usable rebuild, Onlook preview.
---

# Component Import

Rebuild an external reference as a native Component. Fidelity serves usability, never the reverse.

## 0. Rules (read once)

- Token budget: never paste raw HTML/CSS into context. Run the parser first, read `summary.md` only, pull slices on demand.
- `modern-web-guidance` skill runs BEFORE writing code (mandatory per that skill). One `search` per concept, `retrieve` only matched guides.
- Project law: utilities in markup, not component classes (`docs/adr/0002-*`); repeating values become Design Tokens (`src/app/globals.css` + `tailwind.config.ts`); vocabulary from `GLOSSARY.md`.
- Non-negotiables in every rebuild: keyboard path for cursor-only interactions, `prefers-reduced-motion` via `src/hooks/use-prefers-reduced-motion.ts`, no hardcoded third-party fonts, no fixed-px radii that break layout, pause offscreen work (`content-visibility` / IntersectionObserver).

## 1. Capture reference (~1 tool call)

```sh
python .agents/skills/component-import/scripts/fetch_reference.py "<url-or-local-path>" --name <slug>
```

- `<slug>`: kebab-case, becomes `components_examples/<slug>/` + `src/components/ui/<slug>.tsx`.
- Read ONLY `components_examples/<slug>/summary.md`. It lists structure stats, detected concepts with guide ids, and token samples.
- CodePen shell pages carry no code: if `css_chars` is ~0, ask user to paste HTML/CSS into `raw/` files, then re-run with the local path. Do not crawl further.
- Split refs (separate `.css` file): append `--extra-css path/to.css`.
- Need detail? Pull one slice, capped: `--slice css-vars|selectors|body --budget-chars 2000`.

## 2. Extract concepts (report the count)

From `summary.json → concepts`, confirm each against the actual slice and report:

`N conceitos reaproveitáveis: <concept> → guia <guide-id> (+ o que vira padrão novo)`.

Concept families and their canonical guides:

| Family | Signals | Guide id |
|---|---|---|
| Scroll | ScrollTrigger, view-timeline, sticky, parallax, scrub | `scroll-entry-exit-effects`, `parallax-scroll-effects`, `scrollytelling`, `scroll-progress-indicator` |
| Pointer | hover spotlight, tilt 3D, magnetic, mousemove | `motion`, `physics-based-easing` |
| Motion | keyframes, transitions, entry/exit, view transitions | `animate-element-entry-exit`, `motion` |
| Shader/Canvas | WebGL/GLSL/three, `<canvas>`, particles, blend/blur glow | `apply-webgl-shaders`, `visual-effects`, `large-scene-rendering` |
| Layout | anchor positioning, container queries, clamp() | `anchor-positioning-tab-underline`, `size-aware-styling`, `fluid-scaling` |

Drop false positives (dead keyframes, cursor-only handlers with no fallback). Each kept concept must name where else in the project it could be reused.

## 3. Decide fidelity × usability (say it out loud)

Write 4–8 lines before coding: what transfers / what does not / what changes and why.

| Keep faithful | Adapt or drop |
|---|---|
| Rhythm, hierarchy, motion intent, brand of the effect | Hardcoded colors → Design Tokens; fixed radii → `rounded-card`/scale; external fonts → system stack; cursor-only → keyboard + touch; infinite heavy loops → paused offscreen + reduced-motion static frame |

Retrieve the matched `modern-web-guidance` guides now (Step 2 ids + `motion`/`accessibility` when behavior changes). Note deviations for the commit/`.scratch/` record.

## 4. Rebuild (project shape)

- Reference stays in `components_examples/<slug>/` (HTML + image + `summary.md`).
- Component in `src/components/ui/<slug>.tsx`: props typed, `cn()` from `@/lib/utils`, utilities in markup, `aria-hidden` on decorative layers.
- Tokens in `globals.css` + `tailwind.config.ts` when a value repeats or the canvas must edit it.
- Mirror existing section pattern (`src/components/sections/*-stage.tsx`, e.g. `beam-stage.tsx`): one `<section id="<slug>">` with 2–4 specimens of the same Component, wire into `src/app/page.tsx`.
- Then: `pnpm lint`, `pnpm design:export`, `pnpm design:check`.

## 5. Stage in Onlook

- Dev server + Frame showing the section route (per `AGENTS.md` working-with-Onlook).
- Verify with `evaluate_in_frame` (computed styles of the effect layer) and `capture_frame` (look vs reference). Fix from the Frame, not from memory.
- Record in commit/`.scratch/<slug>.md`: reference URL, concept count, transfers-vs-drops, guide ids consulted.

## Done when

`summary.md` exists, concept count reported, component + stage section render in a Frame, checks pass (`lint`, `design:check`, motion/GPU checks for animated/shader work), deviations recorded.
