# Handoff — sessão de integração Onlook + OpenCode

Data: 2026-12-09. Repositório: `D:\Projetos\AI\OpenCode\onlook-testes`. Branch de trabalho: `main`, limpo. Esta sessão entregou o exportador de Preset e Registry (F9).

Este arquivo existe para outra sessão continuar sem reler o histórico. Leia `AGENTS.md`, `GLOSSARY.md` e `.scratch/onlook-integracao/` antes de mexer no código.

## O que é o projeto

Workspace de teste para desenhar com o Onlook e implementar com o OpenCode sobre o mesmo código. Stack: Next.js 16 com App Router, TypeScript, Tailwind 3.4, shadcn-style base, pnpm.

O Onlook trabalha numa cópia em git worktree. A fonte de verdade é este repositório em `main`; a ponte é o remote `origin` em `https://github.com/Coruja-1/onlook-testes`.

## Ambiente

- Node `v22.22.0`, pnpm `12.26.0`. Sem bun.
- Onlook Studio 2.1.4 em `D:\Programas\Onlook.exe`.
- Worktree ativo: `C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin`, branch `coruja-1/hero-design`.
- Dev server do Frame: `http://localhost:3000`. O Onlook normalmente inicia; depois de um install no worktree, suba manualmente (F10).
- MCP do Onlook registrado no OpenCode como servidor `onlook`, via o bridge stdio `C:\Users\Corujão\AppData\Roaming\Onlook Studio\mcp-bridge.mjs`. Fora do OpenCode, o servidor HTTP fica em `127.0.0.1:47820` com token em `mcp.json`. O token e a porta mudam a cada abertura; use o bridge, nunca a URL fixa.

## Ciclo de trabalho

1. Editar em `main`, neste repositório.
2. `git push origin main`.
3. No worktree: `git rebase main`.
4. Se o commit mexeu em `package.json` ou `pnpm-lock.yaml`: `pnpm --dir "<worktree>" install --frozen-lockfile`.
5. Verificar no Frame pelos MCPs: `evaluate_in_frame`, `read_frame`, `capture_frame`, `list_frames`.

Para HMR que não aplica depois do rebase, force navegação: `set_frame_url` para a mesma URL com um parâmetro novo. Isso sempre resolveu.

## Arquivos

- `src/app/globals.css`: Design Tokens como CSS variables, classes `.glass`, `.glass-dark`, `.glass-rim`, `.glass-sheen`, `.hero-aurora`, `.showcase-stage`, `.aurea-stage`, `.stage-noise`, `.glass-button`, e `@property` dos ângulos do botão.
- `tailwind.config.ts`: mapeia tokens para utilitários, incluindo `stage`, `glow.warm`, `glow.cool`, `gold`, `borderRadius.card`.
- `src/components/ui/glass-card.tsx`: card de vidro com `tone` e `rim`.
- `src/components/ui/virtual-card.tsx`: cartão AUREA, tilt e brilho por ponteiro, revelação do número.
- `src/components/ui/liquid-shader.tsx`: shader WebGL2, paleta lida dos tokens, pausa fora de tela, pausa manual.
- `src/components/ui/glass-button.tsx`: pílula de vidro 3D, estados em `em`.
- `src/components/ui/beam-slider.tsx`: slider com feixe, split de texto atrás e controles. `beam-particles.tsx` é a camada de partículas. Ver `.scratch/slide-card-beam.md`.
- `src/components/ui/button.tsx`: botão base com variantes e `asChild`.
- `src/components/sections/{hero,showcase,shader-stage}.tsx`: Seções da página.
- `src/components/sections/beam-stage.tsx`: demonstração do BeamSlider.
- `components_examples/<nome>/`: referências. O workflow está no `AGENTS.md`.
- `design/`: artefatos exportados, gerados por `scripts/export-design.mjs`: `preset.json`, `tailwind-preset.cjs`, `registry.json`. Ver `design/README.md`.

## Decisões registradas

- `docs/adr/0001-tailwind-v3-for-onlook-compat.md`: Tailwind 3.4, porque o Onlook lê `tailwind.config`.
- `docs/adr/0002-utilitarios-em-vez-de-classes-de-componente.md`: utilitários na marcação; classe de componente só para o que utilitário não expressa, como máscara e gradiente cônico.
- `GLOSSARY.md`: Design Token, Componente, Seção, Preset, Registry, Design Source, Canvas, Frame.

## Achados

`.scratch/onlook-integracao/findings.md` traz F1 a F8 com evidência. Os que mais importam:

- F6: dependência nova exige install no worktree, senão o Frame quebra com `Module not found`.
- F7: não existe painel de componentes. Componente entra no design pelo código da página.
- F8: WebGL2 renderiza e é capturado. Dois defeitos clássicos: não chamar `loseContext()` em cleanup de React, e atribuir o uniform de resolução em todo mount.
- F10: `pnpm install` no worktree derruba o dev server em execução; o Onlook não reinicia sozinho. Suba `pnpm dev` no worktree e o Frame reconecta.
- F11: motion e pausa por `content-visibility` verificados fora do Frame com `pnpm check:motion`.
- F12: orçamento inicial medido: 60 fps no scroll com vidro, shader ~0,6 ms/frame, INP 32 ms.
- F13: `pnpm worktree:sync` recusa worktree sujo e só então publica, rebaseia e instala.
- F14: BeamSlider renderiza no Frame, `errorCount: 0`; split e partículas ativos. Motion coberto pelo `check:motion`.

## Comandos úteis

```bash
pnpm build
pnpm lint
pnpm design:export
pnpm design:check
pnpm check:motion
pnpm worktree:sync
git push origin main
git -C "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" rebase main
pnpm --dir "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" install --frozen-lockfile --store-dir "C:\.pnpm-store\v11"
pnpm --dir "C:\Users\Corujão\AppData\Roaming\Onlook Studio\workspaces\github-com-coruja-1-onlook-testes\teal-merlin" run dev -- --port 3000 --hostname 0.0.0.0
```

## Pendências

1. Exportador: entregue. Preset e Registry gerados por `pnpm design:export`, com `pnpm design:check` para CI. Ver F9.
2. Motion: `prefers-reduced-motion` e a pausa por `content-visibility` testados fora do Frame com `pnpm check:motion`, agora incluindo o BeamSlider. Ver F11.
3. Performance: orçamento inicial medido e registrado. Repetir ao somar vidro ou canvas, e medir a GPU num perfil com tools de sistema. Ver F12 e o orçamento do BeamSlider em `.scratch/slide-card-beam.md`.
4. Worktree: `pnpm worktree:sync` recusa canvas sujo e só então publica, rebaseia e instala. Ver F13.

Sem pendência aberta. Próximo aprofundamento opcional: perfil de GPU do `backdrop-filter` e das partículas.

## Estado do design

Página única com quatro Seções: Hero com tokens e vidro, Showcase com espécimes de `GlassCard`, cartão AUREA sobre stage escura e quatro `GlassButton`, BeamStage com o `BeamSlider` (feixe, split de texto, partículas e controles) e ShaderStage com o fundo WebGL2. Tudo verificado no Frame com `errorCount: 0`.

## Regra de ouro

Componente novo segue o workflow do `AGENTS.md`: referência em `components_examples/`, análise do que transfere, implementação com tokens, verificação no Frame, desvios registrados no commit.
