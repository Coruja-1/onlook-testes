# onlook-testes

Workspace de teste para design e desenvolvimento de UI com Onlook + OpenCode.

- O Onlook edita o design visualmente; o OpenCode refatora o mesmo código.
- Design Tokens: CSS variables em `src/app/globals.css`, mapeadas em `tailwind.config.ts`.
- Componentes reutilizáveis: `src/components/ui`.
- Exportação: Preset de tokens e Registry de componentes em `design/`, gerados por `pnpm design:export`.

## Rodar

```bash
pnpm dev
```

## Verificar

```bash
pnpm lint
pnpm build
pnpm design:check   # artefatos de design atualizados
pnpm check:motion   # reduced motion e pausa, com o dev server no ar
```

## Sincronizar com o Onlook

```bash
pnpm worktree:sync
```

Publica `main`, rebaseia o worktree do Onlook e instala. Recusa árvore suja antes de tocar no canvas.

## Docs

- `AGENTS.md`: workflow de componentes e regras de trabalho.
- `GLOSSARY.md`: vocabulário do projeto.
- `.scratch/onlook-integracao/`: spec, achados e handoff.
- `.scratch/slide-card-beam.md`: análise e desvios do BeamSlider.
- `design/README.md`: formato do Preset e do Registry.
