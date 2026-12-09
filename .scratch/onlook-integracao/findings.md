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

## F8: WebGL2 renderiza dentro do Frame

O Frame do Onlook desenha canvas WebGL2 acelerado, e `capture_frame` captura o resultado. Um probe com canvas 2D vermelho e canvas WebGL verde apareceu na captura, e o shader do projeto apareceu vivo.

Prova de estado: `u_resolution` em `[1024, 420]`, `gl.getError()` igual a `0`, contexto não perdido, e a captura mostrando o campo azul em fbm.

Dois defeitos encontrados no caminho, ambos de remontagem:

1. `WEBGL_lose_context().loseContext()` no cleanup matava o contexto no segundo mount, que é o que o StrictMode faz. Removido.
2. O guard de resize pulava a atribuição de `u_resolution` quando o canvas já tinha o tamanho certo. No segundo mount o uniform ficava em `[0, 0]`, a divisão dava NaN e o shader pintava preto. Agora o uniform é atribuído em todo mount.

Pausa: o botão visível congela `u_time`, como manda a WCAG 2.2.2 para animação automática com mais de cinco segundos.

Não testado no Frame: a ramificação de `prefers-reduced-motion`, porque não consegui emular a media feature de dentro do frame, e a pausa por `content-visibility`.

## F9: o exportador deriva Preset e Registry da própria fonte

`pnpm design:export` lê `globals.css` e `src/components/ui` e grava `design/`:

- `preset.json`: 34 tokens, 29 com caminho no Tailwind, 2 pulados por valor vazio (`--in-oklab`, `--in-oklch`).
- `tailwind-preset.cjs`: `theme.extend` completo, consumível por outro projeto.
- `registry.json`: 5 Componentes, 1 conjunto de variantes `cva`.

Verificação no Frame: os 34 tokens do Preset conferem com `getComputedStyle` do `documentElement` nos temas claro e escuro. As únicas diferenças são de serialização do navegador (`0.2` vira `.2`, `rgb()` vira `hex` no box-shadow), não de valor.

`pnpm design:check` compara fonte e artefatos e falha quando estão desatualizados.

Consequência: o Preset pode ser publicado junto do projeto sem cópia manual. O Registry ainda não tem consumidor no Onlook 2.1.4, que não expõe painel de Componentes (F7); ele serve para artifact e para versões futuras.

## F10: install no worktree derruba o dev server em execução

`pnpm install` recriou `node_modules` enquanto o dev server rodava. O Turbopack passou a falhar em toda dependência (`Module not found: @swc/helpers`, `class-variance-authority`, `clsx`, `@radix-ui/react-slot`), porque os módulos em memória apontavam para caminhos recriados.

O Onlook não reinicia o servidor sozinho: `list_frames` mostrou `server: dead`, e nem fechar e reabrir a aba do Projeto subiu o servidor de novo. A recuperação é subir o dev server fora do Onlook e apontar o Frame:

```bash
pnpm --dir "<worktree>" run dev -- --port 3000 --hostname 0.0.0.0
```

Depois disso `server` volta a `live`, sem precisar mudar a URL do Frame. Consequência: depois de `pnpm install` no worktree, reiniciar o dev server antes de confiar no Frame.

Causa da recriação: o store global fica em `D:\.pnpm-store`, e o worktree fica em `C:`. Hard link entre discos não funciona, então o pnpm cai para `C:\.pnpm-store` e recria `node_modules` a cada install. Instalar com o store explícito evita a recriação:

```bash
pnpm --dir "<worktree>" install --frozen-lockfile --store-dir "C:\.pnpm-store\v11"
```

Com o store explícito, dois installs seguidos terminam em menos de 100 ms e o dev server continua vivo.

## F11: motion e pausa verificados fora do Frame

`pnpm check:motion` (`scripts/check-motion.mjs`) sobe um Chromium headless via DevTools Protocol e prova o que o Frame não deixa emular:

- `prefers-reduced-motion` desde o primeiro script: o shader fica `static`, sem animar.
- Troca da media feature com a página viva: `running` vira `static`; voltar retoma `running`.
- `content-visibility: auto`: shader em view `running`; fora de view `static`; ao voltar, `running` de novo.

Detalhe do caminho: `Emulation.setEmulatedMedia` aplica depois do primeiro script do documento, então o load com reduced usa `Page.addScriptToEvaluateOnNewDocument` para trocar `matchMedia` antes do app rodar. Sem isso o teste dá falso negativo.

## F12: orçamento de performance inicial

Medido no browser embutido, viewport 1936x932, DPR 1, dev server, shader em `1024x420`:

- Vidro em scroll: 134 frames em 2,2 s, 60 fps, nenhum frame acima de 50 ms. Com e sem `backdrop-filter`, o pacing fica igual (16,6 ms médio, 16,8 ms p95). No trace, `Commit` por volta de 0,25 ms/frame e `PrePaint` por volta de 0,15 ms/frame, sem long task real (o `EvaluateScript` de 54 ms era o próprio teste).
- Shader rodando 5 s: 312 `requestAnimationFrame`, `FireAnimationFrame` 183,5 ms (0,59 ms/frame), `FunctionCall` 137,7 ms (0,44 ms/frame), `Commit` 88 ms, `PrePaint` 60 ms. Um frame de 58 ms na primeira compilação do shader.
- Shader pausado 5 s: 1,7 ms de script, zero `requestAnimationFrame`.
- INP: pausar movimento 32 ms; revelar número do cartão 32 ms. Nenhuma interação acima de 50 ms.

Limite: o trace é do renderer; o custo de GPU do `backdrop-filter` não aparece nele. O pacing de 60 fps sem queda é a evidência disponível de que não há jank neste cenário. Orçamento inicial: interação abaixo de 50 ms e shader perto de 0,6 ms/frame de main thread; medir de novo ao somar vidro ou canvas.

## F13: a sincronização do worktree é uma guarda, não uma rotina manual

`pnpm worktree:sync` (`scripts/sync-worktree.mjs`) faz o ciclo inteiro só quando é seguro:

- Recusa `main` com mudança pendente.
- Recusa worktree com edição do canvas pendente, e lista os arquivos. Rebase em cima disso é como o trabalho do canvas se perde.
- Com os dois limpos: `git push origin main`, `git rebase main` no worktree e `pnpm install --frozen-lockfile --store-dir "C:\.pnpm-store\v11"`.

O caminho do worktree vem de `ONLOOK_WORKTREE`; sem a variável, usa o caminho conhecido da máquina. O store explícito evita a recriação de `node_modules` do F10.

Testado nos dois caminhos: `main` sujo aborta e lista os arquivos; os dois limpos publicam, rebaseiam e instalam em menos de 100 ms, e o dev server continua de pé.

## F14: o BeamSlider roda no Frame e no browser embutido

O Componente novo entra no design pelo código da Seção (`beam-stage.tsx`), como manda o F7. No Frame do Onlook: `errorCount: 0`, região com `aria-label`, 5 grupos anunciados, split de 58% no card do meio e partículas em modo `active`.

A janela do Onlook estava minimizada na hora da captura, então o Chromium não desenhou o Frame e o `capture_frame` fez um load novo da URL, sem o scroll atual. A verificação visual e a medição de 60 fps foram feitas no browser embutido apontando para o mesmo servidor do worktree.

`pnpm check:motion` cobre o slider também: parado com reduced motion e em movimento sem ela.

## F15: custo de GPU do vidro e das partículas

`pnpm check:gpu` (`scripts/check-gpu.mjs`) mede o que o trace do renderer não vê. Ele sobe o Chromium headless com ANGLE/D3D11 e aborta se o renderer for SwiftShader, porque medição de software não descreve a placa. Confere o renderer com `WEBGL_debug_renderer_info`.

Método: trace do processo GPU com as categorias `gpu`, `viz`, `cc` e `disabled-by-default-gpu.service`. O script soma os slices de topo da thread `CrGpuMain` e da `VizCompositorThread`, divide pelos frames apresentados (`SwapBuffers` no trace, não o contador de `requestAnimationFrame`) e lê 5 s × 3 repetições, mediana. Cada cenário é um load novo: o vidro desliga por regra CSS injetada e as partículas e o shader pelos botões reais de pausa. O script confere quantos elementos têm `backdrop-filter` aplicado, então nunca mede um cenário com a regra inativa.

Placa: AMD Radeon RX 580 2048SP, ANGLE D3D11, 1936×932, ~56 fps em todos os cenários, sem frame perdido (`SwapBuffers` igual ao rAF). Tempo ocupado da thread GPU por frame:

| Cenário | GPU ms/frame | GPU utilizada |
| --- | --- | --- |
| base, vidro desligado | 0,15 | 0,9% |
| vidro, fundo estático | 0,15 | 0,9% |
| vidro em scroll | 1,94 | 10,9% |
| partículas | 2,03 | 11,3% |
| shader | 1,05 | 5,9% |
| tudo | 2,62 | 14,7% |

O que os números dizem:

- Com o fundo parado, o `backdrop-filter` custa zero: o Chrome guarda a textura desfocada e reusa. Subir o blur de 28 px para 120 px não muda o custo medido. O custo existe quando o fundo muda; no scroll ele vai a 1,94 ms/frame.
- A partícula custa mais que o vidro em cena parada: 2,03 ms/frame contra 0,15. É o canvas 2D redesenhando 30 vezes por segundo.
- O shader WebGL2 é o mais barato dos três por frame (1,05 ms), mesmo com o `fbm` de cinco oitavas.
- Tudo junto fica em 2,62 ms de GPU por frame, 15,8% do orçamento de 16,6 ms de um frame a 60 fps. O script falha acima de 10 ms por frame.

Limite: o headless não tem uma tela física; os números descrevem a rasterização e a apresentação num swap chain virtual. Servem para comparar cenários e achar regressão, não como benchmark absoluto.

## Pendente

- Repetir o orçamento quando houver mais camadas de vidro ou mais de um canvas.
