# Prisma
Confirmar versão do client/CLI, adapter, datasource, provider (SQLite ou PostgreSQL) e comandos locais. Não pressupor que todos os consumidores usam PostgreSQL.
- Schema e migrations versionados; gerar client e validar consumidores após mudança. Nunca db push em produção nem reset em banco real; migrate dev apenas em desenvolvimento descartável.
- Select explícito, filtros de autorização e paginação; includes não podem ampliar escopo. Evitar N+1 e transações longas.
- Transação no proprietário; usar client transacional em todos os efeitos atômicos. Tratar conflitos/unique e concorrência conforme provider; não importar pressupostos de locks PostgreSQL para SQLite.
- Evoluir campos obrigatórios com compatibilidade/backfill/validação quando dados existentes exigirem; manter dados históricos. Não excluir campo sem consumidores mapeados.
- Testar client gerado e escopo negativo. Aplicar o contrato de [PostgreSQL](postgresql.md) para migrations, rollback, backup/restore e upgrade quando for o banco; em SQLite, preservar arquivo, WAL e política de processo e testar esses controles conforme o engine.

## Qualificação por versão e fronteira transacional
Selecionar documentação e skills oficiais pela versão travada de CLI, client e adapter; APIs e comandos de gerações distintas não são intercambiáveis. Antes de upgrade, revisar alterações incompatíveis, client gerado, configuração, tipos públicos e consumidores. Em operações concorrentes, confirmar suporte do provider e adapter a isolamento, timeout e transações interativas; escolher atomicidade ou controle otimista conforme invariante. Retentar somente conflito transitório identificado, com limite, sem repetir efeitos externos. Comparar schema resultante, histórico e upgrade N-1 em banco isolado. Referências: https://www.prisma.io/docs/ai/tools/skills e https://github.com/prisma/skills (17/12/2026); nenhuma atualização de versão implícita.
