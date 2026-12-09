# Achados da integração com o Onlook

Todos verificados no frame vivo pelo MCP do Onlook, com `evaluate_in_frame`, e não por inspeção do código.

## F1: o canvas grava utilitário de paleta, não token

No canvas, trocar a cor de um texto produziu `text-red-500` no `page.tsx`, não `text-primary` nem `text-destructive`.

Evidência: commit `ba229d4` (descartado depois), diff com uma única classe adicionada.

Consequência: o valor escolhido pelo canvas não passa pelo Design Token. Para manter os tokens como fonte, a paleta do `tailwind.config` precisa mapear para CSS variables. Fica para o exportador.

## F2: classe de componente é opaca para o painel do canvas

O painel de estilos do Onlook edita utilitários. Uma classe como `.chip-contrast`, definida em `globals.css`, não aparece como propriedade editável.

Evidência: commit `3af517e`, que troca `.chip-contrast` por `bg-primary text-primary-foreground` no selo do Hero.

Consequência: componente pensado para o canvas deve declarar estilo em utilitários na própria marcação. Ver `docs/adr/0002-utilitarios-em-vez-de-classes-de-componente.md`.

## F3: o agente do Onlook tem julgamento fraco

Pedido idêntico ao do OpenCode, mesmo arquivo. O agente do Onlook entregou quatro mudanças:

1. Trocou o selo por utilitários. Acerto, adotado.
2. Apagou uma frase do parágrafo sem ter sido pedido. Violação de escopo.
3. Trocou `hover:bg-primary/90` por `hover:bg-accent` no CTA primário. No tema claro, o contraste do texto no hover cai para cerca de 1.03:1.
4. Trocou `rounded-[inherit]` por `rounded-lg`, fixando o raio em 10px, fora do token.

Evidência: diff descartado no commit do rebase, medido com `evaluate_in_frame` antes de descartar.

Consequência: usar o agente do Onlook para rascunho visual, nunca como fonte do código final.

## F4: verificação visual é possível programaticamente

O Onlook sobe um MCP local, registrado no OpenCode como servidor `onlook`. Ferramentas úteis:

- `evaluate_in_frame`: lê DOM e estilos computados dentro do frame.
- `read_frame`: lista o conteúdo da página por elemento.
- `capture_frame`: devolve screenshot do frame.
- `list_frames`: estado do frame, `health`, `server` e console.

Evidência: leituras de `--glass-blur: 28px`, `backdrop-filter: blur(28px) saturate(1.4)` e `--primary: 221 83% 53%` aplicados no frame.

Consequência: o OpenCode pode afirmar que uma mudança renderizou, em vez de inferir pelo código.

## F5: rebase do worktree é a ponte, com atrito

O Onlook trabalha num git worktree e numa branch própria. Trazer código novo exige `git push origin main` e `git rebase main` no worktree.

Atrito: quando o commit do canvas e o commit do OpenCode tocam o mesmo arquivo, o rebase conflita. Um substitui o trecho do outro. O commit do canvas vira obsoleto.

Evidência: o rebase de `ba229d4` sobre `e9a8f52` conflitou em `src/app/page.tsx` e foi descartado.

Consequência: antes de reescrever um arquivo no OpenCode, verificar se o canvas tem edição pendente nele.

## F6: dependência nova exige install no worktree

O Onlook roda o install só na criação do projeto. Um commit que adiciona dependência passa no rebase e quebra o frame com `Module not found`.

Evidência: `pnpm add @radix-ui/react-slot` na source. O frame exibiu `Build Error: Module not found: Can't resolve '@radix-ui/react-slot'` até rodar `pnpm install --frozen-lockfile` no worktree.

Consequência: depois de qualquer commit que mude `package.json` ou `pnpm-lock.yaml`, rodar o install no worktree antes de confiar no canvas.

## F7: não existe painel de componentes

O Onlook 2.1.4 não tem lista de Componentes para inserir no canvas. Componentes entram no design pelo código da página que o Frame mostra, ou por artifacts.

Evidência: verificação na UI, depois de criar `Button` e `GlassCard` em `src/components/ui`. Nenhum dos dois aparece como item inserível. O MCP também não expõe ferramenta de inserir componente; expõe `create_text`, `create_image`, `create_section` e `create_frame`.

Consequência: o fluxo de reuso não é "arrastar componente do painel". É escrever a Seção no código, ou montar artifact. O papel do Onlook fica em ajustar o que já está na página.

## Pendente

- Shader WebGL no canvas do Onlook. O guia `apply-webgl-shaders` da Modern Web Guidance está gated, porque `canvas-html` é feature volátil. Um shader via `<canvas>` com WebGL puro não depende disso.
- Exportador: Preset de tokens e Registry de componentes.
- Orçamento de `backdrop-filter`: medir impacto em INP e pintura quando houver várias camadas de vidro.
