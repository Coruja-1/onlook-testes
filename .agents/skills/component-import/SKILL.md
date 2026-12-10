---
name: component-import
description: |
  Import a CodePen/demo/blog reference that ships code (HTML, CSS, JS) and rebuild it as a project Component.
  Trigger for: "codepen", "recreate this effect", "reference html/css", "import this component",
  "rebuild this demo", or any URL/folder holding real markup plus styles and behaviour.
  Produces: capture, condensed briefing, confirmed effect concepts recorded in the ledger, faithful-but-usable rebuild, Onlook staging.
  Needs code: a screenshot alone is a design brief, not an import.
---

# Component Import

Reconstruir uma referência externa como Componente nativo. Fidelidade serve usabilidade, nunca o contrário.

## 0. Antes de tudo

- **Consultar o ledger** (`docs/effects/EFFECTS.md`) — é a memória de efeitos do projeto. Compor a partir dela é obrigatório, não opcional.
- `modern-web-guidance`: `search` antes de escrever código, `retrieve` só dos guias que casaram. Rode antes da fase 5.
- Lei do projeto: utilitários na marcação (`docs/adr/0002-*`), valores repetidos viram Design Token (`globals.css` + `tailwind.config.ts`), vocabulário do `GLOSSARY.md`.
- Nunca colar HTML/CSS/JS cru no contexto. `summary.md` é o único arquivo lido de saída; o resto vem por fatia com `--budget`.
- Sem código não há importação. Título, descrição, memória ou screenshot não substituem a fonte.

## Fases (cada uma tem portão; portão falhou, pare)

### 0. Consultar o ledger

```sh
python .agents/skills/component-import/scripts/effects.py list
python .agents/skills/component-import/scripts/effects.py list --guide <guide-id>
python .agents/skills/component-import/scripts/effects.py list --component <slug> --full
```

Anote 1–3 conceitos existentes que o novo Componente pode compor. **Portão:** você consegue dizer o que já existe e o que é genuinamente novo.

### 1. Capturar

Caminho barato primeiro — sem browser e sem custo de contexto:

```sh
python .agents/skills/component-import/scripts/capture_pen.py "<url do pen>" --name <slug>
```

Grava `components_examples/<slug>/capture.json` e imprime só os tamanhos. O CodePen responde
403 a `urllib` sem headers, mas serve a página a um UA de browser; o payload fica em
`textarea#init-data`.

Se falhar (exit 4), use o browser:

1. `browser.tabs.open({ url })`.
2. `browser.evaluate` com o conteúdo de `scripts/extract_pen.js` (expressão única).
3. Grave o retorno em `components_examples/<slug>/capture.json`.

**Portão:** `capture.json` existe e tem `html`, `css` ou `js` não vazio, e `css_pre_processor`/`js_pre_processor` iguais a `none` (o script já para com exit 3 caso contrário).

Falhou a captura (pen privado, login, bloqueio): peça export `.zip` do CodePen ou a colagem do código. Duas tentativas e para. **Proibido reconstruir por descrição.**

Captura acima de ~24KB no caminho do browser: peça o export em vez de passar pelo contexto.

### 2. Analisar

```sh
python .agents/skills/component-import/scripts/analyze_reference.py \
  --capture components_examples/<slug>/capture.json --name <slug>
```

Ler **só** `components_examples/<slug>/summary.md` (teto 1.2KB). Detalhe por fatia, sempre com teto:

```sh
... --slice behavior --budget 1200   # listeners, timers, observers, globals, libs
... --slice css-vars --budget 800    # cores, vars, raios, fontes, durações
... --slice selectors --budget 600
... --slice body --budget 1200       # estrutura sem scripts/styles
... --slice js --budget 1500         # último recurso: só o trecho que decide algo
```

**Portão:** você sabe o comportamento (eventos, loop, ciclo de vida) sem ter lido o JS cru inteiro.

### 3. Confirmar conceitos e buscar guias

Do `summary.json → concepts`, confirme cada um contra o `behavior` e descarte falso positivo (keyframe morto, handler sem fallback). Relate:

`N conceitos reaproveitáveis: <id> → guia <guide-id> (+ onde mais serviria)`

Famílias: scroll, pointer, motion, shader, canvas, visual, layout, theme, a11y, type. Sem guia correspondente, registre `none` — **nunca invente id**.

**Portão:** cada conceito tem evidência no código e um destino de reuso nomeado.

### 4. Decidir fidelidade × usabilidade

Escreva 4–8 linhas antes de codar: o que transfere, o que não transfere, o que muda e por quê.

- Padrão `native`: tokens do projeto, escala de raio, fonte do sistema, layout fluido.
- `fidelity=high` (só quando pedido): valor cru sem token entra como utilitário arbitrário (`bg-[hsl(120,100%,20%)]`, `shadow-[0_0_9px_...]`). `style={{}}` inline só quando CSS não expressa.
- Nos dois modos, portões obrigatórios: teclado para interação de ponteiro, `prefers-reduced-motion` via `src/hooks/use-prefers-reduced-motion.ts`, pausa fora de tela, sem fonte de terceiro, sem lib nova.

**Portão:** a lista de desvios está escrita e você consegue justificar cada um.

### 5. Reconstruir

- Componente em `src/components/ui/<slug>.tsx`; tipos nas props, `cn()`, utilitários na marcação, `aria-hidden` no decorativo.
- Cabeçalho do arquivo lista **conceito → guide id** e os desvios, no formato do `matrix-terminal.tsx`.
- Referência fica em `components_examples/<slug>/` (`capture.json`, `source/`, `summary.md`).
- Seção em `src/components/sections/<slug>-stage.tsx` com 2–4 espécimes do mesmo Componente, ligada em `src/app/page.tsx`.
- Lib de terceiro: usa se já está em `package.json`; senão reimplementa nativo.

**Portão:** `pnpm lint` e `pnpm build` verdes.

### 6. Verificar no browser

Animações e timing se medem no browser interno contra o dev server local, nunca no Frame (o Frame roda sem GPU e suspende `requestAnimationFrame`).

- (a) Screenshot lado a lado referência × componente.
- (b) Propriedades computadas (`getComputedStyle`, `getImageData`, `measureText`) para cor, blur, tamanho, posição.
- (c) Métricas de movimento: quadros por segundo, tempo até fim do ciclo, prova de que o loop parou.

Sem ferramenta de diff de pixel.

**Portão:** três provas anexadas no `.scratch/<slug>.md`; estado final estável depois do último frame.

### 7. Registrar

```sh
python .agents/skills/component-import/scripts/effects.py append \
  --id <conceito> --family <familia> --guide <guide-id> \
  --mechanism "<mecanismo>" --where src/components/ui/<slug>.tsx \
  --component <slug> --params "<valores>" --caveat "<armadilha>"
```

`append` deduplica por id: conceito existente recebe o componente em `usado por`. Conceito novo entra como linha nova.

`.scratch/<slug>.md`: URL, contagem de conceitos, transfers-vs-drops, guide ids, provas, e nota de rodada (r2, r3) na reimportação.

**Portão:** ledger atualizado e scratch escrito.

### 8. Handoff

`pnpm design:export` + `pnpm design:check`, Frame aberto na seção, e parada para aprovação visual.

**Pronto = checks verdes + seu ok no Frame.** Sem aprovação, não está pronto.

## Reimportar o mesmo slug

Sobrescreve `capture.json`, `source/`, analise e componente. Ledger recebe só a diferença. `.scratch/<slug>.md` é reescrito com a nota da rodada.

## Ledger

`docs/effects/EFFECTS.md`, uma linha por mecanismo, chave `mecanismo + guide` (nunca nome de componente). Conceito vira primitivo em `src/lib/effects/` só na segunda reutilização; antes disso, a implementação fica no Componente.
