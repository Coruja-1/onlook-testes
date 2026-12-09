# Artefatos exportáveis

Gerados por `scripts/export-design.mjs` a partir da Design Source. Não editar à mão.

- `preset.json`: Preset com todos os Design Tokens lidos de `src/app/globals.css`, nos temas `:root` e `.dark`, com grupo, formato e caminho no Tailwind.
- `tailwind-preset.cjs`: Preset do Tailwind pronto para consumo, com `theme.extend` mapeado para as CSS variables.
- `registry.json`: Registry dos Componentes de `src/components/ui`, com props declaradas, herança de elemento HTML, defaults, `"use client"` e variantes `cva`.

## Regenerar

```bash
pnpm design:export
```

## Verificar se está atualizado

```bash
pnpm design:check
```

Lê a fonte e compara com os arquivos em disco. Sai com código 1 quando há diferença. Roda antes de commit que mexa em `globals.css`, `tailwind.config.ts` ou `src/components/ui`.

## Regras

- As CSS variables são a fonte de verdade. O preset não inventa valor.
- Tokens com valor vazio, como `--in-oklab`, entram em `skipped`: são flags de `@supports`, não valores exportáveis.
- Só token de cor com utilitário no Tailwind recebe caminho `tailwind`. Token interno de vidro, como `--glass-bg`, fica fora do preset de utilitários.
- O Registry descreve o que o componente declara. Props herdadas de `React.ComponentProps<"button">` aparecem em `inherits`, não repetidas em `props`.
