# Slide card beam

Referência: `components_examples/slide_card_beam/` (HTML/CSS/JS, Three.js r128 via CDN).
Implementação: `src/components/ui/beam-slider.tsx`, `beam-particles.tsx`, `src/components/sections/beam-stage.tsx`.

## O que transferiu

- Marquee infinito com inércia: posição, velocidade, direção, atrito até uma velocidade mínima.
- Arrasto por ponteiro com inércia, roda horizontal e controles de pausa, reset, direção e leitura de velocidade.
- Feixe central que divide cada card: à direita aparece o conteúdo, à esquerda a camada de trás. O corte é um percentual por card, sem ler o DOM a cada frame. A camada de trás é transparente: mostra o stage e o brilho do feixe, sem painel preto atrás do texto. Borda e sombra ficam só na camada da frente, então o corte não desenha emenda.
- Partículas emitidas pelo feixe, com intensidade maior enquanto algum card está sendo cortado.
- Texto atrás como slot por item (`back`), com gerador determinístico de código.

## O que não transferiu

- Three.js r128 por CDN. O sistema de partículas virou canvas 2D aditivo, sem dependência externa.
- Imagens remotas de cartão. A demo usa gradientes dos Design Tokens; o slot `content` aceita qualquer coisa.
- Tamanho fixo de 400×250 e 30 cards. Largura, altura e gap são props, e as cópias são calculadas pela largura do container.
- `getBoundingClientRect` de todos os cards a cada frame. O corte usa aritmética de posição, índice e passo.
- Regeneração de todo o texto cinco vezes por segundo. O fragmento é gerado uma vez por card e o flicker fica no CSS.
- `wheel` de `deltaY` com `preventDefault`, que sequestrava o scroll da página. Só `deltaX` ou `shift+wheel` movem o slider; o scroll vertical continua do navegador.
- Listeners globais sem cleanup, `document.body` mutado e `setInterval` eterno. Tudo vive em efeitos com cleanup.
- Card sempre animado. `prefers-reduced-motion` congela o slider, as partículas e o flicker; fora de tela e com a aba oculta, também pausa.

## Extrações

- `src/hooks/use-prefers-reduced-motion.ts`: `useSyncExternalStore`, com o valor real já no primeiro render do cliente.
- `src/lib/code-fragment.ts`: gerador de fragmento de código por seed.
- `src/components/ui/beam-particles.tsx`: camada de partículas reutilizável, com `active` e `paused`.
- `src/components/ui/beam-slider.tsx`: API `items`, `back`, `controls`, `onScanningChange`, medidas e velocidade.
- `src/components/sections/beam-stage.tsx`: demonstração com cards do projeto, integrada à página.

## Orçamento medido

Browser embutido, viewport 1936×932, shader pausado para isolar o slider:

- 60 fps no idle, 0 frames acima de 50 ms.
- Slider rodando 5 s: 622 `requestAnimationFrame` (slider + partículas), `FireAnimationFrame` 263 ms, `Commit` 145 ms, `RunTask` 1,67 s. Antes do throttle do rótulo e das partículas: 463 ms, 288 ms e 2,04 s.
- Slider pausado 5 s: 89 ms de script, zero long task.
- Partículas: 56 ambientes + até 120 do feixe, desenhadas a 30 fps. Rótulo de velocidade só escreve quando o inteiro muda; o split só escreve quando muda mais de 0,05%.
- GPU (`pnpm check:gpu`, RX 580, ANGLE D3D11, 56 fps): base 0,15 ms/frame; vidro parado 0,15; vidro em scroll 1,94; partículas 2,03; shader 1,05; tudo 2,62. O vidro só custa quando o fundo muda. Ver F15 em `.scratch/onlook-integracao/findings.md`.

## Desvios registrados

- Scroll vertical não é sequestrado; roda horizontal ou `shift+wheel` movem o slider.
- Código atrás é estável por card, com flicker CSS, em vez de regenerar texto aleatório.
- Cards demo são gradientes de token, não imagens de terceiros.
- As cópias usadas para o loop infinito ficam `aria-hidden` e `inert`; só o primeiro conjunto é anunciado.
- O texto do rodapé "Inspired by evervault" não foi copiado.

## Verificação

`pnpm lint`, `pnpm build`, `pnpm check:motion` (shader e slider, com reduced motion em load e troca ao vivo), `pnpm check:gpu` e Frame do Onlook com `errorCount: 0`.
