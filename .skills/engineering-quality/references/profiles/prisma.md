# Prisma
Confirmar versão do client/CLI, adapter, datasource, provider (SQLite ou PostgreSQL) e comandos locais. Não pressupor que todos os consumidores usam PostgreSQL.
- Schema e migrations versionados; gerar client e validar consumidores após mudança. Nunca db push em produção nem reset em banco real; migrate dev apenas em desenvolvimento descartável.
- Select explícito, filtros de autorização e paginação; includes não podem ampliar escopo. Evitar N+1 e transações longas.
- Transação no proprietário; usar client transacional em todos os efeitos atômicos. Tratar conflitos/unique e concorrência conforme provider; não importar pressupostos de locks PostgreSQL para SQLite.
- Evoluir campos obrigatórios com compatibilidade/backfill/validação quando dados existentes exigirem; manter dados históricos. Não excluir campo sem consumidores mapeados.
- Testar migrations, client gerado, rollback, escopo negativo, backup/restore e upgrade. Para SQLite preservar arquivo, WAL e política de processo; para PostgreSQL consultar perfil específico.
