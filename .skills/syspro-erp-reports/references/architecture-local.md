# Desenvolvimento Reports

Metodologia transversal pertence às skills gerenciadas; selecionar arquitetura somente quando houver decisão de fronteira e Quality para implementação. Para alteração de API, aplicar [contrato API](../../engineering-quality/templates/api-contract.md).

## Fronteiras locais
- Tela: app/<rota>/page.tsx (Server Component); interação: components/<nome>-client.tsx.
- Regra de acesso/consulta externa: app/api/<recurso>/route.ts autenticada; chamada Syspro exclusivamente em lib/syspro-api.ts, nunca no client.
- RBAC por CNPJ, admin versus user, payload limitado; consultas anuais podem trazer milhares de itens. Preservar datas DD/MM/AAAA na API Syspro.
- Schema em prisma/schema.prisma; migration revisável e prisma generate, seed quando necessário; migrate dev exclusivamente em banco de desenvolvimento descartável.
- TypeScript estrito; comentários para decisões não óbvias; erros HTTP reais e feedback no cliente.
- Suspense para useSearchParams; componentes client grandes separam orquestração e apresentação.
- Consultar syspro-erp-reports para armadilhas Prisma 7/adapter e contratos reais.

## Validação
Usar [testes locais](testing-ci.md) para check/build/E2E isolado e [ergonomia local](../../syspro-reports-design-system/references/mobile-accessibility.md) para QA visual. Fluxo real com Syspro somente em ambiente autorizado. Commit/push conforme solicitação; nunca executar deploy como check genérico.
