# Evolução tecnológica — adoção e consolidação

Base: main após PR #30. Preservar a referência de 590 testes unitários e 54 E2E; executar homologação integrada antes do merge.

## Primitives de interface

O shadcn/ui adotou Base UI como padrão para novos projetos em julho de 2026, mantendo Radix suportado. Referência: https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default. Não tratar Radix como descontinuado.

Inventário de manifestos em 17/12/2026: Reports usa radix-ui 1.9.0; Portal Syspro usa pacotes Radix individuais; Brivel ERP usa dropdown Radix e React Aria; LifeOS usa @base-ui/react 1.9.0; Athlete Hub e Offer Hub não declaram Radix/Base UI nos manifestos web examinados. Engineering Core não depende diretamente dessas primitives.

Direção proposta: avaliar Base UI para novas interfaces e piloto Reports, tomando LifeOS como referência, sem impor migração aos demais consumidores. Preservar tokens, API pública dos wrappers locais e identidade visual. Não instalar duas bibliotecas permanentemente nem substituir componentes sem evidência de paridade.

| ID | Entrega |
|---|---|
| UI01 | Inventariar imports, wrappers, slots, portais, data attributes e dependências transitivas |
| UI02 | Comparar implementação LifeOS, documentação oficial e padrão Engineering Core |
| UI03 | Piloto de uma primitive de baixo risco com teste de paridade |
| UI04 | Validar foco, teclado, Escape, leitores de tela, mobile, temas e reduced motion |
| UI05 | Decidir migração por evidências e remover dependências somente após zero consumidores |

## Outras frentes

- CORE: sincronizar revisão oficial e corrigir documentação histórica; não editar cópias gerenciadas manualmente.
- QUERY: chaves tipadas, queryOptions, cancelamento, isolamento, cache e remoção de estados redundantes sem perder filtros submetidos.
- TABLE: modelo único, preferências, pesquisa, ordenação, paginação e exportação com paridade.
- TS/QA: contratos Zod nas fronteiras, segurança de tipos, propriedades comerciais e cobertura crítica.
- PERF: medir bundles, tempo e memória antes de otimizar.
- SEC/PWA: configuração Better Auth, revogação e investigação ECONNRESET sem mascarar exceções.
- INFRA: preservar SQLite/Prisma/Better Auth; preparar fronteiras para integração futura com Portal sem migração efetiva.

Não atualizar dependências em massa. Mudanças de UI não devem alterar regras comerciais. O Core foi sincronizado na revisão 9b52f73. O PR #31 reúne a migração dos sete componentes, a configuração base-nova, a centralização das invalidações e a auditoria ui:check. A remoção de Radix do manifesto/lockfile e a homologação integrada permanecem pendentes.
