# Handoff — sessão de integração Onlook + OpenCode

Data: 2026-12-09. Repositório: `D:\Projetos\AI\OpenCode\onlook-testes`. Branch `main`, limpo e igual a `origin/main`. Último commit de código antes desta entrega: `040ece7`. Worktree do Onlook limpo, no mesmo estado.

Esta sessão entregou: exportador de Preset e Registry (F9), testes de motion e orçamento de performance (F11/F12), guarda de sincronização do worktree (F13), o BeamSlider (F14) e o perfil de GPU do vidro e das partículas (F15), incluindo a camada de texto transparente do beam.

Leitura inicial: `AGENTS.md`, `GLOSSARY.md`, `.scratch/onlook-integracao/{spec,findings,handoff}.md` e `.scratch/slide-card-beam.md`.

## O que é o projeto

Workspace de teste para desenhar com o Onlook e implementar com o OpenCode sobre o mesmo código. Stack: Next.js 16 com App Router, TypeScript, Tailwind 3.4, base shadcn-style, pnpm.

O Onlook trabalha numa cópia em git worktree. A fonte de verdade é este repositório em `main`; a ponte é o remote `origin` em `https://github.com/Coruja-1/onlook-testes`.

## Ambiente

- Node `v22.22.0`, pnpm `12.26.0`. Sem bun.
- Onlook Studio 2.1.4 em `D:\Programas\Onlook.exe`.
- Worktree ativo: `C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin`, branch `coruja-1/hero-design`.
- Dev server do Frame: `http://localhost:3000`, rodando como processo destacado. O Onlook normalmente inicia, mas não reinicia sozinho depois de install (F10); suba com `pnpm dev -- --port 3000 --hostname 0.0.0.0`.
- MCP do Onlook registrado no OpenCode como servidor `onlook`, via o bridge stdio `C:\Users\Corujão\AppData\Roaming\Onlook Studio\mcp-bridge.mjs`. Fora do OpenCode, o servidor HTTP fica em `127.0.0.1:47820` com token em `mcp.json`. O token e a porta mudam a cada abertura; use o bridge, nunca a URL fixa.
- Store do pnpm em `C:\.pnpm-store\v11` para o worktree. O store padrão fica em `D:` e não faz hard link para `C:`, o que recria `node_modules` a cada install (F10).

## Como retomar

1. `pnpm worktree:sync` publica `main`, rebaseia o worktree e instala. Ele recusa árvore suja (F13).
2. `pnpm design:check` falha se Preset ou Registry estiverem velhos.
3. `pnpm check:motion` precisa do dev server no ar; cobre shader e BeamSlider, com reduced motion no load e troca ao vivo.
4. `pnpm check:gpu` mede o custo de GPU que o trace do renderer não vê. Precisa do dev server no ar e de Chromium com GPU real; aborta com código 2 se o renderer for SwiftShader.
5. `list_frames` deve mostrar `server: live` e `errorCount: 0`. Se o HMR não aplicar depois do rebase, force navegação com `set_frame_url` para a mesma URL e um parâmetro novo.
6. Edite em `main`, commite, rode `pnpm worktree:sync` de novo. Não edite o worktree pelo OpenCode; ele é a cópia do canvas.

## Arquivos

- `src/app/globals.css`: Design Tokens como CSS variables, classes `.glass`, `.glass-dark`, `.glass-rim`, `.glass-sheen`, `.hero-aurora`, `.showcase-stage`, `.aurea-stage`, `.stage-noise`, `.glass-button`, e `@property` dos ângulos do botão. Também classes do beam (`.beam-item-front`, `.beam-item-back`, `.beam-code-flicker`), tokens `--beam` e `--beam-glow`, e o keyframe do flicker.
- `tailwind.config.ts`: mapeia tokens para utilitários, incluindo `stage`, `glow.warm`, `glow.cool`, `gold`, `borderRadius.card`.
- `src/components/ui/glass-card.tsx`: card de vidro com `tone` e `rim`.
- `src/components/ui/virtual-card.tsx`: cartão AUREA, tilt e brilho por ponteiro, revelação do número.
- `src/components/ui/liquid-shader.tsx`: shader WebGL2, paleta lida dos tokens, pausa fora de tela e pausa manual.
- `src/components/ui/glass-button.tsx`: pílula de vidro 3D, estados em `em`.
- `src/components/ui/beam-slider.tsx`: slider infinito com feixe, split de texto atrás e controles.
- `src/components/ui/beam-particles.tsx`: canvas 2D aditivo, ambiente e emissão do feixe.
- `src/hooks/use-prefers-reduced-motion.ts`: `useSyncExternalStore`, valor correto já no primeiro render do cliente.
- `src/lib/code-fragment.ts`: gerador determinístico do texto de código.
- `src/components/ui/button.tsx`: botão base com variantes e `asChild`.
- `src/components/sections/{hero,showcase,shader-stage}.tsx`: Seções da página.
- `src/components/sections/beam-stage.tsx`: demonstração do BeamSlider com cards do projeto.
- `components_examples/<nome>/`: referências. O workflow está no `AGENTS.md`.
- `design/`: artefatos gerados por `scripts/export-design.mjs`: `preset.json`, `tailwind-preset.cjs`, `registry.json`. Ver `design/README.md`.
- `scripts/`: `dev.mjs`, `export-design.mjs`, `check-motion.mjs`, `check-gpu.mjs`, `sync-worktree.mjs`.

## BeamSlider

API genérica: `items: { content, back?, label? }[]`, `itemWidth`, `itemHeight`, `gap`, `speed`, `controls`, `onScanningChange`. Cada card tem duas camadas; o feixe no centro define o split percentual. A camada de trás é transparente e revela o stage e o glow; borda e sombra ficam só na camada da frente, sem emenda no corte.

Comportamento: autoplay com atrito até 30 px/s, drag com inércia, roda horizontal ou `shift+wheel`, pausa/reset/direção, setas do teclado na região e espaço para pausar. Pausa fora de tela, com aba oculta e com reduced motion. Cópias do loop são `inert` e `aria-hidden`.

Custo: dois loops de `requestAnimationFrame` (slider e partículas); partículas limitadas a 56 ambientes + 120 do feixe, desenhadas a 30 fps. Orçamento e desvios completos em `.scratch/slide-card-beam.md`.

## Decisões registradas

- `docs/adr/0001-tailwind-v3-for-onlook-compat.md`: Tailwind 3.4, porque o Onlook lê `tailwind.config`.
- `docs/adr/0002-utilitarios-em-vez-de-classes-de-componente.md`: utilitários na marcação; classe de componente só para o que utilitário não expressa, como máscara, gradiente cônico e o split com duas camadas.
- `GLOSSARY.md`: Design Token, Componente, Seção, Preset, Registry, Design Source, Canvas, Frame, Beam e Split.
- `pnpm worktree:sync` substitui o ciclo manual de push + rebase + install.

## Achados

`.scratch/onlook-integracao/findings.md` traz F1 a F14 com evidência. Os que mais importam:

- F6: dependência nova exige install no worktree, senão o Frame quebra com `Module not found`.
- F7: não existe painel de componentes. Componente entra no design pelo código da página.
- F8: WebGL2 renderiza e é capturado. Dois defeitos clássicos: não chamar `loseContext()` em cleanup de React, e atribuir o uniform de resolução em todo mount.
- F9: Preset e Registry gerados da fonte; `design:check` falha quando estão velhos. Verificação no Frame: 34 tokens batiam antes do beam; agora o Preset tem 36.
- F10: install no worktree derruba o dev server. Use `--store-dir "C:\.pnpm-store\v11"` e reinicie se necessário.
- F11: motion e pausa por `content-visibility` verificados fora do Frame com `pnpm check:motion`.
- F12: orçamento inicial: 60 fps no scroll com vidro, shader ~0,6 ms/frame, INP 32 ms.
- F13: `pnpm worktree:sync` recusa worktree sujo antes de publicar, rebasear e instalar.
- F14: BeamSlider renderiza no Frame com `errorCount: 0`; split e partículas ativos.
- F15: `pnpm check:gpu` mede GPU por frame. Vidro parado custa zero (textura em cache); em scroll, 1,94 ms/frame. Tudo junto, 2,62 ms de 16,6 ms.

Detalhe operacional: com a janela do Onlook minimizada, o Chromium não desenha o Frame e `capture_frame` devolve um load novo da URL salva, sem o scroll atual. Nesse caso, use o browser embutido no mesmo `localhost:3000` para inspeção visual e medição.

## Comandos úteis

```bash
pnpm build
pnpm lint
pnpm design:export
pnpm design:check
pnpm check:motion
pnpm check:gpu
pnpm worktree:sync

# equivalentes manuais do sync
git push origin main
git -C "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" rebase main
pnpm --dir "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" install --frozen-lockfile --store-dir "C:\.pnpm-store\v11"

# dev server do Frame
pnpm --dir "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" run dev -- --port 3000 --hostname 0.0.0.0
```

## Entregas desta sessão

1. Exportador: `design/preset.json`, `design/tailwind-preset.cjs`, `design/registry.json`, com `design:check`. Ver F9.
2. Motion: `scripts/check-motion.mjs` cobre reduced motion no load, troca ao vivo e pausa por `content-visibility`, para shader e BeamSlider. Ver F11.
3. Performance: orçamento de vidro, shader e BeamSlider. Ver F12 e `.scratch/slide-card-beam.md`.
4. Worktree: `scripts/sync-worktree.mjs`. Ver F13.
5. BeamSlider: componente genérico, partículas, texto atrás, seção demo e tokens. Ver F14.
6. GPU: `scripts/check-gpu.mjs` e `pnpm check:gpu`. Vidro, partículas e shader medidos na thread GPU. Ver F15.

## Pendências

Nenhuma pendência aberta. Próximo aprofundamento opcional: repetir o orçamento de GPU quando houver mais camadas de vidro ou mais de um canvas.

## Estado do design

Página única com quatro Seções: Hero com tokens e vidro; Showcase com espécimes de `GlassCard`, cartão AUREA e quatro `GlassButton`; BeamStage com o `BeamSlider` (feixe, split de texto transparente, partículas e controles); ShaderStage com o fundo WebGL2. Tudo verificado no Frame com `errorCount: 0`.

## Últimos commits

- `040ece7` docs: nota da camada transparente
- `6bd1774` fix(beam): remove a borda da frente e a emenda do corte
- `248a330` fix(beam): camada de texto transparente
- `92f3729` docs: verificação do BeamSlider
- `2e4dabc` feat(ui): BeamSlider
- `9556000` feat(worktree): guarda de sincronização
- `8fcb366` test(motion): reduced motion e pausa
- `801adaf`, `b759671`: exportador e store do pnpm

## Regra de ouro

Componente novo segue o workflow do `AGENTS.md`: referência em `components_examples/`, análise do que transfere, implementação com tokens, verificação no Frame e desvios registrados no commit ou em `.scratch/`.
