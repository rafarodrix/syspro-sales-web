---
name: frontend-performance
description: Use quando alterar renderização, consultas ou bundle das telas analíticas do Reports; não para ajustes visuais isolados.
---

# Performance de frontend

Antes de alterar APIs do framework, leia o guia correspondente em `node_modules/next/dist/docs/`.

Aplicar [frontend](../engineering-quality/references/frontend.md) e [Next.js](../engineering-quality/references/profiles/nextjs.md) como referências canônicas; abaixo ficam os limites do Reports.

## Decisões do projeto

- Páginas e layouts ficam como Server Components. Marque somente a menor fronteira interativa com `"use client"`.
- Não serialize o mesmo conjunto de vendas para múltiplos componentes. Passe somente campos necessários ou resultados agregados.
- Paralelizar somente consultas independentes e autorizadas, respeitando o limite de concorrência Syspro; fan-out variável por empresa passa pelo mecanismo local limitado.
- Avaliar `next/dynamic` para abas analíticas e exportadores pesados fora da primeira tela, sem atrasar interação essencial; medir bundle e tempo antes/depois.
- Cálculos analíticos devem ser funções puras testadas; memoização somente por custo observado, nunca para garantir correção ou isolamento.
- Listas grandes usam paginação, `content-visibility` ou virtualização; não renderize milhares de linhas de uma vez.
- Novos arquivos de domínio não devem virar agregadores genéricos. Ao tocar em `lib/vendas.ts`, prefira extrair um domínio coeso mantendo reexports durante a migração.

## Verificação

Rode `npm run check`, `npm run build` e o fluxo Playwright afetado. Compare chunks do build quando adicionar biblioteca ou aba pesada.
