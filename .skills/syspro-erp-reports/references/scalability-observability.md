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


## PERF01–PERF06 — próxima rodada

Dashboard carrega a visão integrada (estoque/compras, entregas e financeiro) somente mediante ação explícita para empresa individual; análises comerciais ficam disponíveis independentemente. Exportação executiva aguarda a visão integrada, sem exportar ausência como zero. Oportunidades carrega sinais autorizados necessários à carteira, sem gerar distribuições usadas apenas pelo dashboard. O processamento derivado da recuperação de clientes e carteira é memoizado pelas bases/escopo efetivos.

Kardex: horários são conciliados a partir dos movimentos já filtrados e de suas datas reais (não da data de documento). Janelas sequenciais de no máximo 15 dias, sem lacunas inteiras vazias; resposta excedente usa o divisor adaptativo existente. Não buscar horas sem movimentos nem reter chaves alheias ao recorte. A ausência de horários mantém a política histórica, mas cancelamento é propagado. Eventos syspro_kardex_exportacao, syspro_kardex_horas e syspro_kardex_cobertura_horas distinguem etapas e cobertura. A revisão de paridade do saldo em caso de hora faltante permanece necessária.

Cache: evento syspro_cache_state registra entradas, peso lógico (registros), expirações, evicções e RSS do processo, não bytes do cache; limites e TTLs inalterados. Expiração lógica é aplicada na consulta; limpeza física ocorre na próxima operação. Para medir latência real, capture uma janela representativa de logs PM2, pipe para node scripts/resumir-latencia-syspro.mjs e compare p50/p95 por domínio, rota e estágio, hits/misses/joins e pico de RSS. Não enviar logs com credenciais ou payload. Rodar npm run benchmark:dashboard para 1/5 empresas e períodos com até 50 mil registros sintéticos; não confundir CPU de fixture com latência ERP ou INP. Homologação real exige operações 7/30/90/365 dias, empresas autorizadas, recortes densos/esparsos, cache frio/quente e memória ao longo do TTL. Registrar ambiente, SHA, quantidade de linhas/empresas, medições e paridade. 
