# Onlook integration

Objetivo: provar se o Onlook serve como superfície visual deste repositório, com o OpenCode mantendo o código. O teste cobre o ciclo completo: edição no canvas, código no repositório, tokens como fonte e verificação visual do resultado.

## Setup

- Onlook Studio 2.1.4, instalado em `D:\Programas\Onlook`.
- O Onlook cria um git worktree próprio a partir de `main` e trabalha numa branch dele.
- O código-fonte vive neste repositório; a ponte entre os dois é o remote `origin`.
- O Onlook expõe um servidor MCP local em `127.0.0.1:47820`, com ferramentas de verificação.

## Escopo

Dentro: tokens, componentes, seções, glass, shaders, exportação de design.

Fora: autenticação, banco de dados, deploy.

## Ciclo de trabalho

1. O Onlook edita o worktree, ou o OpenCode edita `main` neste repositório.
2. `git push origin main` publica o que o OpenCode escreveu.
3. `git rebase main` no worktree traz o código para o canvas.
4. O OpenCode verifica o render pelo MCP, com `evaluate_in_frame` e `capture_frame`.

## Restrição conhecida

O rebase reescreve arquivos de uma vez. Um commit do canvas que edite o mesmo trecho de um arquivo reescrito gera conflito. O commit do canvas costuma ficar obsoleto quando o trecho foi substituído.

## Workflow de componente

Componentes começam como referência e terminam como código do projeto.

1. A referência fica em `components_examples/<nome>/`, com o HTML e a imagem.
2. Análise antes do código: o que transfere e o que não transfere. Observar cor fixa, raio fixo, fonte de terceiro, interação só de mouse, ausência de `prefers-reduced-motion` e marcação que quebra a página.
3. Implementação em `src/components/ui/`, com utilitários na marcação, conforme a ADR-0002. Valor que se repete vira Design Token em `src/app/globals.css` e `tailwind.config.ts`.
4. Verificação no Frame pelo MCP `onlook`: `evaluate_in_frame` para estilo computado, `capture_frame` para o visual.
5. Desvios da referência registrados no commit ou neste diretório.
