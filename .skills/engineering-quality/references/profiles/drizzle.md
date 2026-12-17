# Drizzle
Confirmar versão, dialect, schema proprietário, configuração e journal reais. Aplicar perfil PostgreSQL quando for o banco.
- Schema tipado com constraints físicas; migration gerada/revisada e registrada conforme cadeia local. Não editar histórico aplicado, renumerar journal ou usar push em produção.
- Usar instância/pool proprietário; passar a mesma tx a todos os repositórios do agregado. Não chamar conexão global dentro de operação que exige atomicidade.
- Queries parametrizadas e projeção explícita; joins e count conforme filtros; não carregar todas as colunas por conveniência. Manter precisão monetária e snapshots conforme domínio.
- Validar geração e journal do Drizzle; aplicar o aceite de [PostgreSQL](postgresql.md) quando for o banco. Para outros dialects, testar instalação vazia, upgrade, rollback, FK e concorrência conforme engine real; mock não demonstra integridade.
- Baseline e comparação de instalações seguem documentação específica; não generalizar exceções de um produto.

## Fronteira ORM e erros
- Erros do driver podem estar encapsulados em cause. Identificar SQLSTATE na cadeia de causas com limite ou detecção de ciclos; mapear apenas códigos/constraints esperados ao erro de domínio, após rollback; propagar outros erros sem divulgar SQL ou parâmetros ao cliente. Testar inclusão e atualização conflitantes em banco real.
- Validar compatibilidade do objeto com o driver/ORM antes de gravar JSONB: mapas de protótipo nulo vindos de parsers podem não ser aceitos por verificações de entidade. Materializar DTO próprio, preservando conteúdo e proteção contra poluição de protótipo na origem. Não usar conversão genérica para esconder tipos inválidos. Testar persistência e leitura fiel do conteúdo, concorrência e rollback.

## Segurança de dependências — observação Offer Hub
Auditoria local de 15/12/2026 identificou GHSA-gpj5-g38j-94v9 em ORM <0.45.2; candidato estável 0.45.4. Better Auth 1.7.30 declara peer ORM ^0.45.2 ou linha 1.0 RC compatível. Kit 0.31.11 estável observado ainda precisa de avaliação da cadeia @esbuild-kit/esbuild vulnerável; não adotar downgrade automático proposto pelo audit nem RC 1.0.0-rc.6 sem qualificação. Em projeto novo, considerar migrations SQL versionadas e migrador oficial compatível sem Kit se demonstrada equivalência de schema, journal, instalação vazia, upgrade, rollback e drift; não manter duas fontes de verdade. Gate inclui auditoria completa e omit=dev, instalação limpa e teste real PostgreSQL. Nenhuma versão nova homologada por esta observação.

## Geração, aplicação e capacidades do driver
Distinguir geração/revisão de SQL, aplicação pelo migrador proprietário e introspecção; escolher uma autoridade para schema e journal por consumidor. Revisar SQL destrutivo, rename, backfill e locks antes de aplicar. Verificar suporte efetivo do driver a transações interativas, savepoints e isolamento; HTTP, batch e conexão persistente não são equivalentes. Demonstrar rollback parcial/total e propagação de erro com o driver instalado, sem substituir constraints por tipagem TypeScript. Referências: https://orm.drizzle.team/docs/migrations ; https://orm.drizzle.team/docs/transactions ; https://orm.drizzle.team/docs/connect-neon (17/12/2026).
