---
title: Instalar a CLI
description: Instale o neuroplex globalmente, rode com npx ou configure passo a passo.
---

O pacote npm `neuroplex` é a CLI e o servidor MCP, e já traz as skills do Claude Code. Ele precisa do **Node.js 20 ou mais novo**.

```bash
npm install -g neuroplex
neuroplex --version
```

## Sem instalar

Todos os comandos também funcionam com `npx`:

```bash
npx neuroplex init
```

## Passo a passo

O `neuroplex init` e a skill `/neuroplex` cuidam destes passos. Você também pode rodar um por um:

```bash
neuroplex install                                    # skills /neuroplex e /neuroplex-update do Claude Code
neuroplex scan .                                     # grafo estrutural em ../seu-projeto-brain
neuroplex tasks --brain ../seu-projeto-brain         # enriquecimento pela IA: ler o código e responder com `neuroplex write`
neuroplex build --brain ../seu-projeto-brain --git   # notas, vault do Obsidian, commit
neuroplex connect --brain ../seu-projeto-brain       # registra o servidor MCP no Claude Code
```

## Para você ou para o projeto

O `install` e o `connect` aceitam `--scope`:

| Escopo | O `install` põe as skills em | O `connect` registra o servidor em |
|---|---|---|
| `user` (padrão) | `~/.claude/skills` | sua configuração do Claude Code, para todos os projetos |
| `project` | `.claude/skills` no projeto | o `.mcp.json` do projeto, para todo o time receber |

## Onde o cérebro fica

Por padrão, o cérebro fica em uma pasta ao lado do projeto, chamada `<pasta-do-projeto>-brain`. Para usar outro lugar, passe `--brain <pasta>` ao `init` ou ao `scan`.
