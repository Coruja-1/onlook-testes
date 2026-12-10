# Matrix terminal — registro de importação

- Referência: https://codepen.io/tmrDevelops/pen/jEEdNy ("Old School Script Relay")
- Via de entrada: colagem do HTML pelo usuário (CodePen responde 403 a fetch automatizado em todos os endpoints: página, embed, oEmbed, cdpn.io).
- Conceitos reaproveitáveis (5): renderer auto-digitado em canvas → `large-scene-rendering`; brilho fósforo (shadowBlur + `lighter`) → `visual-effects`; rastro por fade alfa → `motion`; cursor bloco → padrão próprio; scroll seguidor (translate) → `scroll-entry-exit-effects` (adaptado).
- Guias Modern Web Guidance consultados: `canvas 2d` (search), `expose-canvas-content-to-browser-features` + `efficient-background-processing` (retrieve).
- Transfere: paleta fósforo (120/100%/20% + 50%), glow 9, fade 0.4, cursor 10×14, ASCII art do Inspector Gadget, digitação char-a-char do próprio código.
- Adapta/descarta: canvas `window` → container com ResizeObserver; rAF infinito no fim → para no último char; sem `prefers-reduced-motion` → frame estático final; canvas invisível a AT → `<pre class="sr-only">` (guia canvas-html com gate de feature volátil, fallback padrão); DPR travado em 1 (custo do shadowBlur); `contentvisibilityautostatechange` → IntersectionObserver (mais simples, mesmo efeito); `content-visibility: auto` no wrapper.
- Sem tokens novos: verdes do canvas vivem só no paint (uso único), stage reusa `bg-stage`.
- Verificação: seção `#matrix` no Frame (3 espécimes), screenshot com fósforo/cursor/rastro, `pnpm lint` + `design:export`/`design:check` ok, `pnpm build` ok na worktree.
- Infra: servidor :3000 da worktree estava servindo build obsoleto (erro `@swc/helpers`); rebuild + restart do `next start` resolveram.
