# Effects Ledger

What this project already knows how to do, learned from imported references.

Read this **before** designing a new Component: compose from existing effects
instead of rediscovering them. One row per mechanism, keyed by mechanism + guide,
not by component name. A repeated concept does not get a second row: the new
component is added to `usado por`.

Query it with the ledger CLI instead of reading the whole file:

```sh
python .agents/skills/component-import/scripts/effects.py list
python .agents/skills/component-import/scripts/effects.py list --family canvas
python .agents/skills/component-import/scripts/effects.py list --guide motion --full
python .agents/skills/component-import/scripts/effects.py list --component beam-slider
```

`guia` is the Modern Web Guidance id that was consulted, or `none` when no guide
matched. A concept becomes a reusable primitive in `src/lib/effects/` only on its
second reuse; until then the implementation stays in the component.

| conceito | familia | guia | mecanismo | onde vive | parametros | usado por | armadilhas |
|---|---|---|---|---|---|---|---|
| glass-surface | visual | visual-effects | blur do token + rim em gradiente com mascara + sheen soft-light | src/components/ui/glass-card.tsx | blur 28px, saturate 140%, rim gradiente | glass-card, virtual-card | blur e caro; nao animar o backdrop-filter |
| glass-rim-specular | visual | visual-effects | anel especular via gradiente + mask, nao border | src/components/ui/glass-card.tsx | rounded-[inherit] | glass-card, virtual-card | mask precisa de -webkit- em Safari antigo |
| pointer-tilt | pointer | motion | rotateX/rotateY por ponteiro com perspective e retorno suave | src/components/ui/virtual-card.tsx | perspective 1000px, rotate max 6deg | virtual-card | so ponteiro; sem teclado nem toque |
| sheen-follow | visual | visual-effects | brilho segue o ponteiro via CSS custom property atualizada em pointermove | src/components/ui/virtual-card.tsx | --mx/--my em %, mix-blend soft-light | virtual-card | escrever em rAF, nao por evento |
| shader-fbm-warp | shader | apply-webgl-shaders | fragment shader WebGL2 com fbm e domain warp, paleta dos tokens | src/components/ui/liquid-shader.tsx | WebGL2, preserveDrawingBuffer false | liquid-shader | pausar fora de tela; DPR limitado |
| shader-pointer-light | shader | apply-webgl-shaders | luz do shader segue o ponteiro em uniform | src/components/ui/liquid-shader.tsx | uniform vec2 pointer | liquid-shader | ler ponteiro sem bloquear paint |
| beam-split | visual | visual-effects | corte percentual por card entre camada da frente e camada de tras, via --beam-split | src/components/ui/beam-slider.tsx | split 0-100%, 0.05% deadband | beam-slider | nao ler getBoundingClientRect por frame |
| marquee-inertia | motion | physics-based-easing | posicao + velocidade + atrito ate velocidade minima | src/components/ui/beam-slider.tsx | atrito ~0.94, vmin | beam-slider | sem cleanup o loop vaza |
| additive-particles | canvas | large-scene-rendering | sprite em canvas offscreen + composite lighter + pool fixo | src/components/ui/beam-particles.tsx | pool 56 ambientes + 120 do feixe, 30fps | beam-slider | redesenhar sprite por frame mata a GPU |
| digitacao-progressiva | canvas | large-scene-rendering | revela texto char a char por rAF, com estado x/y | src/components/ui/matrix-terminal.tsx | charsPerTick, LINE_H 18 | matrix-terminal | fim precisa de frame opaco unico |
| phosphor-trail | canvas | visual-effects | fade parcial em vez de clear + glow saturado: rastro de fosforo | src/components/ui/matrix-terminal.tsx | FADE alpha 0.4, shadowBlur 9, cor de texto hsla(120,100%,50%) | matrix-terminal | acumulo sobre sobreposicao escurece; cache grava a cor convergida |
| offscreen-cache | canvas | efficient-background-processing | linhas concluidas renderizadas uma vez em canvas offscreen | src/components/ui/matrix-terminal.tsx | drawImage por frame | matrix-terminal, beam-particles | invalidar no resize |
| reduced-motion-static | a11y | motion | frame estatico final quando prefers-reduced-motion reduz | src/hooks/use-prefers-reduced-motion.ts | useSyncExternalStore | glass-card, beam-slider, liquid-shader, matrix-terminal, dot-controls | valor real ja no primeiro render do cliente |
| pause-offscreen | a11y | efficient-background-processing | IntersectionObserver + visibilitychange param rAF fora de tela | src/components/ui/beam-particles.tsx | threshold 0 | beam-slider, matrix-terminal | contentvisibilityautostatechange e alternativa |
| deterministic-fragment | canvas | large-scene-rendering | gerador de codigo por seed, estavel entre renders | src/lib/code-fragment.ts | mulberry32 | beam-slider | nao regenerar por frame |
| keyframes-flicker | motion | motion | flicker de texto em CSS puro em vez de reescrita por JS | src/components/ui/beam-slider.tsx | animation steps | beam-slider | congelar com reduced-motion |
| slot-de-conteudo | layout | none | componente aceita conteudo arbitrario por slot/prop em vez de markup fixo | src/components/ui/beam-slider.tsx | icon (linhas de '#' e '.'), format, label | beam-slider, glass-card, dot-controls | manter label acessivel por item |
| token-mapping | theme | dark-mode | valores da referencia viram CSS variables mapeadas no Tailwind | src/app/globals.css | --glass-bg, --beam, --gold | todo o projeto | nao duplicar valor entre CSS e tema |
| dot-matrix-slider | canvas | large-scene-rendering | grade 15x30 de circulos num canvas, preenchimento proporcional ao valor, redraw so quando o valor muda | src/components/ui/dot-slider.tsx | 450 pontos, raio 0.3 da celula, DPR max 2 | dot-controls | redesenhar por frame e desperdicio; uma passada por mudanca basta |
| invert-on-fill | visual | visual-effects | pontos do icone trocam de cor dentro do preenchimento e crescem 10% | src/components/ui/dot-slider.tsx | radius*1.1, icone ancorado a 60% da altura | dot-controls | icone 21x21 em grade de 15 e cortado de proposito, como no pen |
| value-driven-theme | theme | dark-mode | valor do slider define a lightness do fundo e troca o esquema acima de 50% | src/components/sections/dot-controls-stage.tsx | 95-(1-p)*20, abaixo de 50 = #000 | dot-controls | escopo no stage via CSS vars, nunca no html |
| staggered-ease-in | motion | physics-based-easing | intro em 800ms easeOutCubic com stagger de 150ms por controle | src/components/sections/dot-controls-stage.tsx | delay 300ms, 3 alvos | dot-controls | cancelar rAF e timeout no cleanup |
| sweep-highlight | motion | motion | fundo do link cresce de 0 a 100% e o texto inverte com blend difference | src/components/ui/sweep-link.tsx | 300ms cubic-bezier(.34,1.56,.64,1) | dot-controls | foco de teclado dispara o mesmo efeito |
| dot-grid-backdrop | visual | none | pattern SVG de 30px com circulos de 1px, cor por variavel | src/components/ui/dot-grid.tsx | size 30, inset 2, r 1 | dot-controls | id do pattern precisa ser unico por instancia |
| text-scale-scoped | layout | none | tamanho de texto dirigido por variavel aplicada so aos nos de texto; geometria em em mantem base fixa | src/components/ui/dot-slider.tsx | root text-[12px], --stage-text nos rotulos e titulos | dot-controls | aplicar a variavel num container com geometria em faz o componente inteiro crescer |
