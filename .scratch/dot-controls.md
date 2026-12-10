# Dot controls

Referência: `https://codepen.io/filipz/pen/YPPOKJN` ("Dot Controls").
Captura: `components_examples/dot-controls/` (`capture.json`, `source/`, `summary.md`).
Implementação: `src/components/ui/dot-slider.tsx`, `dot-grid.tsx`, `sweep-link.tsx`, `src/lib/dot-icons.ts`, `src/components/sections/dot-controls-stage.tsx`.

## Conceitos confirmados (9 detectados, 6 novos no ledger)

Novos: `dot-matrix-slider`, `invert-on-fill`, `value-driven-theme`, `staggered-ease-in`,
`sweep-highlight`, `dot-grid-backdrop`.
Compostos do ledger: `token-mapping`, `reduced-motion-static`, `slot-de-conteudo`.

Guias consultados (Modern Web Guidance): `large-scene-rendering`,
`efficient-background-processing`, `visual-effects`, `dark-mode`, `motion`.

## O que transferiu

- Grade 15x30 de pontos com preenchimento proporcional ao valor, recortada do rodapé.
- Ícones 21x21 (sol, alto-falante, A) ancorados a 60% da altura, invertidos dentro do
  preenchimento e 10% maiores, exatamente como no pen.
- Preenchimento do brilho define o esquema: acima de 50% light com lightness
  `95 - (1 - p) * 20`; abaixo, preto puro. Valores conferidos: 68% -> `hsl(223 10% 88.6%)`,
  100% -> `hsl(223 10% 95%)`, dark -> `#000000`.
- Intro escalonado: 800ms `easeOutCubic`, stagger 150ms, delay 300ms, alvos 68 / 45 / 14px.
- Fundo pontilhado de 30px e link com varredura + `mix-blend-mode: difference`.
- Tamanho do texto afeta só a tipografia do stage, como no pen.

## O que não transferiu

- Fontes de terceiro (`TheGoodMonolith`, `PP Neue Montreal` via cdnfonts): texto usa a
  fonte do projeto.
- MP3 remoto com `autoplay` no documento: o áudio só monta quando `audioSrc` é passado,
  e o volume é aplicado no elemento, sem autoplay.
- `data-theme` e `--bg` no `<html>`: o tema agora vive no stage (`data-theme` + CSS vars
  inline), então a página mantém o próprio esquema.
- Canvas em `dpr` pleno: limitado a 2.
- Sem teclado no original: cada slider ganhou `role="slider"`, setas, Page, Home/End.
- Sem `prefers-reduced-motion`: a intro é pulada e vai direto aos alvos.
- Loop de animação livre: não existe aqui; redraw só quando o valor muda. O único rAF é
  a intro de 1,25s, com cleanup.
- Tamanho de texto: no pen as classes `font-size-*` só atingem nós de texto. A primeira
  versão aplicava `--stage-text` no container dos sliders e a geometria deles é em, então
  o controle inteiro crescia. Correção: `DotSlider` fixa a base em `text-[12px]` para a
  geometria e lê `--stage-text` só em rótulo e valor. Medido: com `--stage-text` de 14px
  para 22px, a caixa fica em 126x264 e só a fonte muda.

## Provas (browser interno, `localhost:3100`)
(a) Screenshot lado a lado com o pen: mesma grade, mesmo preenchimento, ícones invertidos
    iguais; diferença visível é a fonte do projeto e a moldura do stage.
(b) Propriedades computadas: `data-theme=light`, `--stage-bg=hsl(223 10% 88.6%)`,
    `--stage-text=14px`, `aria-valuenow=68,45,2`, canvas 221x462 (CSS 147x308 com DPR 1.5).
(c) Movimento: `pnpm check:motion` com `APP_URL=http://localhost:3100` — 15/15 checks,
    incluindo "dot sliders jump to targets under reduced motion" (68,45,2),
    "stay put under reduced motion" e "finish the staggered intro" sob movimento normal.

## Notas

- `check:motion` por padrão bate em `:3000` (worktree). Rodar com `APP_URL` do dev server
  atual, senão o build velho reprova por falta da seção.
- Captura sem custo de contexto: `urllib` com headers de browser passou onde o fetch sem
  headers levava 403 — candidato a virar `capture_pen.py` na skill.
- Frame do Onlook nesta máquina: `get_view` reporta `window_on_screen: false`; com a janela
  fora da tela o renderer para de pintar e `capture_frame` devolve superfície velha (DOM
  atualizado, pixels antigos). Staging feito num Frame próprio (`Dot controls`,
  `http://localhost:3000/#dot-controls`); prova visual e de valores feita no browser
  interno contra `:3000`, que serve o mesmo build.
- Fallback sem rAF: a intro escalonada depende de `requestAnimationFrame`, que o Frame do
  Onlook suspende. Um `setTimeout` no fim da janela da intro aplica os valores alvo, então
  o stage nunca fica preso em 0 num ambiente sem compositor.
