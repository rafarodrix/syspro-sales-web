# Escalabilidade e observabilidade

## Modelo atual

O produto roda localmente em uma instância Next/PM2, perto do Syspro. Otimize primeiro esse modelo.

- Antes de alterar deduplicação/cache, verificar implementação vigente: a chave deve identificar consulta, empresa, período, parâmetros e fronteira de autorização aplicável; preservar TTL e limite de entradas. Compartilhar somente resultado equivalente autorizado, sem duplicar a autoridade de cache.
- Toda fan-out para filiais tem concorrência explícita. Não use `Promise.all` sem limite para número variável de empresas.
- Logue evento, duração, sucesso, rota e identificador interno da empresa. Não registre CNPJ, senha, token ou payload de vendas.
- Cache e rate limit em `Map` são por processo. Não configure múltiplas instâncias PM2 supondo consistência compartilhada.
- SQLite continua adequado enquanto houver uma instância e poucas escritas. Use timeout de lock, migrations, backup e restore testado.

## Fronteiras de cache vigentes
- Cliente: QueryClient autenticado em `src/components/session-query-provider.tsx`, montado no layout raiz; AppShell valida o escopo opaco fornecido pelo servidor. A identidade inclui sessão, usuário, perfil, conjunto de empresas autorizadas e revisão dos cadastros/grupos, nunca rota ou empresa selecionada. Troca de autorização descarta o cliente anterior; logout e eventos de sessão entre abas cancelam/limpam. `useConsulta` e `reportQueryKeys` permanecem em src/lib. Política padrão de 5 min para staleTime/gcTime, retry desabilitado; não adicionar Map, persistência privada ou singleton concorrente. Chaves incluem identidade e recorte efetivo; autorização continua no servidor. Propagar AbortSignal e descartar operações obsoletas; invalidação exata e atualização manual não devem afetar outra chave. Verificar logout, revogação, troca A→B→A e refresh concorrente.
- Servidor: CacheConsultaServidor e syspro-cache-policy possuem autoridade distinta, para resultados já autorizados e filtrados, nunca respostas brutas multiempresa. Chave inclui empresa, conexão efetiva, impressão da credencial, período normalizado e filtros; revalidar autorização antes de servir cache. TTL por domínio (vendas 45s, entregas 10s, estoque/devoluções 20s, financeiro/produção 30s); preservar limites de peso, entradas e operações em voo. Não registrar chave com dados sensíveis. Cancelar espera do consumidor sem interromper outros consumidores ativos; cancelar voo abandonado, manter vaga até término real e impedir gravação após invalidação.
- HTTP/cache de aplicação são fronteiras distintas: preservar no-store quando exigido para resposta privada. Testar chave, isolamento negativo, compartilhamento autorizado, cancelamento, invalidar durante voo e refresh. Medir antes de alterar TTL ou remover camada. Referência central: [frontend](../../engineering-quality/references/frontend.md).

- Vendas: Dashboard, Oportunidades, Vendas e `/relatorios` recebem somente o contexto autorizado do Server Component. `useVendasInicial` e `buscarVendasApi` usam a mesma chave de empresa/período, sem consultar o ERP no RSC; comparação é outra chave e só é solicitada pelas visões que a utilizam. Margens utiliza sua consulta própria, inclusive ao clicar Consultar. Nenhum cache em disco; recarregar a página perde a memória do cliente. Não aumentar TTL para mascarar refetch. Preservar período efetivo no link de navegação.

- Domínios operacionais: `relatorios-client.ts` usa as chaves canônicas do QueryClient para Compras/Produto 360/Visão 360, Entregas, Kardex, Financeiro e Produção. Separação e Entregas são projeções autorizadas distintas; títulos por categoria e situação têm resposta HTTP própria, mas compartilham a consulta ERP autorizada por categoria/período. Primeira consulta ou novo recorte não força atualização; repetir recorte aplicado atualiza explicitamente. TTL cliente curto (10 s pedidos, 20 s estoque/compras, 30 s títulos/produção) sem persistência. Alvo de cobertura e métricas derivadas não identificam consulta remota. Invalidação do cache servidor continua por geração. Na atualização explícita do painel, Compras pode reutilizar vendas recém-atualizadas e forçar apenas o Kardex; se não houver cache válido, consulta vendas normalmente. Evento `syspro_cache_load` mede o tempo de cada carregamento real por domínio; verificar hits, misses e joins junto com a latência de navegação.

## Critérios de evolução

Considere PostgreSQL/cache compartilhado quando houver múltiplos processos, escrita concorrente relevante ou necessidade de alta disponibilidade. Considere Nest somente para API independente, filas/workers, vários consumidores ou deploy separado do frontend. Não introduza essas camadas apenas por crescimento de arquivos.

Monitore latência Syspro, divisões adaptativas, cache hit/miss, chamadas compartilhadas, erros por rota e tamanho dos resultados antes de decidir.

Consultar [operação](../../engineering-quality/references/operations.md) e [evidências](../../engineering-quality/references/evidence.md) para confiabilidade e medição; manter SQLite/PM2 até evidência de necessidade de evolução.
