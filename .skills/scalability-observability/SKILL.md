---
name: scalability-observability
description: Use quando mudar consultas Syspro, cache, concorrência, SQLite ou operação PM2 do Reports; decisões transversais de arquitetura usam Governance.
---

# Escalabilidade e observabilidade

## Modelo atual

O produto roda localmente em uma instância Next/PM2, perto do Syspro. Otimize primeiro esse modelo.

- Antes de alterar deduplicação/cache, verificar implementação vigente: a chave deve identificar consulta, empresa, período, parâmetros e fronteira de autorização aplicável; preservar TTL e limite de entradas. Compartilhar somente resultado equivalente autorizado, sem duplicar a autoridade de cache.
- Toda fan-out para filiais tem concorrência explícita. Não use `Promise.all` sem limite para número variável de empresas.
- Logue evento, duração, sucesso, rota e identificador interno da empresa. Não registre CNPJ, senha, token ou payload de vendas.
- Cache e rate limit em `Map` são por processo. Não configure múltiplas instâncias PM2 supondo consistência compartilhada.
- SQLite continua adequado enquanto houver uma instância e poucas escritas. Use timeout de lock, migrations, backup e restore testado.

## Fronteiras de cache vigentes
- Cliente: QueryClient autenticado em src/components/app-shell.tsx; useConsulta e reportQueryKeys em src/lib. Política padrão de 5 min para staleTime/gcTime, retry desabilitado; não adicionar Map, persistência privada ou singleton concorrente. Chaves incluem identidade e recorte efetivo; autorização continua no servidor. Propagar AbortSignal e descartar operações obsoletas; invalidação exata e atualização manual não devem afetar outra chave. Verificar logout, revogação, troca A→B→A e refresh concorrente.
- Servidor: CacheConsultaServidor e syspro-cache-policy possuem autoridade distinta, para resultados já autorizados e filtrados, nunca respostas brutas multiempresa. Chave inclui empresa, conexão efetiva, impressão da credencial, período normalizado e filtros; revalidar autorização antes de servir cache. TTL por domínio (vendas 45s, entregas 10s, estoque/devoluções 20s, financeiro/produção 30s); preservar limites de peso, entradas e operações em voo. Não registrar chave com dados sensíveis. Cancelar espera do consumidor sem interromper outros consumidores ativos; cancelar voo abandonado, manter vaga até término real e impedir gravação após invalidação.
- HTTP/cache de aplicação são fronteiras distintas: preservar no-store quando exigido para resposta privada. Testar chave, isolamento negativo, compartilhamento autorizado, cancelamento, invalidar durante voo e refresh. Medir antes de alterar TTL ou remover camada. Referência central: [frontend](../engineering-quality/references/frontend.md).

## Critérios de evolução

Considere PostgreSQL/cache compartilhado quando houver múltiplos processos, escrita concorrente relevante ou necessidade de alta disponibilidade. Considere Nest somente para API independente, filas/workers, vários consumidores ou deploy separado do frontend. Não introduza essas camadas apenas por crescimento de arquivos.

Monitore latência Syspro, divisões adaptativas, cache hit/miss, chamadas compartilhadas, erros por rota e tamanho dos resultados antes de decidir.

Consultar [operação](../engineering-quality/references/operations.md) e [evidências](../engineering-quality/references/evidence.md) para confiabilidade e medição; manter SQLite/PM2 até evidência de necessidade de evolução.
