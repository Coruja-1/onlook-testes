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
