# Próxima consolidação — Syspro Reports

## Baseline
Main d6dc7d8, contendo a consolidação anterior homologada no HEAD 01a0206 (576 testes unitários, 50 E2E, cobertura crítica aprovada e zero vulnerabilidades no audit). Esta branch inicia somente com planejamento; não representa deploy nem homologação de novos ajustes.

## Backlog
| ID | Frente | Prioridade | Critério de entrega |
| --- | --- | --- | --- |
| OPS01 | Better Auth Secret e URL | P0 antes do deploy | Verificar BETTER_AUTH_SECRET forte e BETTER_AUTH_URL correta no ambiente real, sem registrar segredos; validar login, sessão e callbacks. |
| TECH01 | ESLint 9 descontinuado | P1 | Avaliar migração para ESLint 10 ou versão suportada, compatibilidade com Next.js e plugins; atualizar lockfile e validar regras sem desabilitar controles. |
| TECH02 | prebuild-install descontinuado | P1 | Identificar dependência transitiva com npm explain, avaliar alternativa suportada sem overrides arriscados; monitorar se não houver solução compatível. |
| PERF01 | LCP dos logos | P1 | Auditar logos acima da dobra, carregamento eager/prioridade quando apropriado, dimensões, tema e evitar downloads redundantes. |
| UI01 | Hierarquia visual | P1 | Revisar títulos, espaçamento, densidade, contraste e consistência claro/escuro. |
| UI02 | Organização das telas | P1 | Revisar navegação, agrupamento, filtros, barras de ações e redução de verbosidade. |
| UI03 | Tabelas e preferências | P1 | Revisar largura, alinhamento, responsividade, paginação, ordenação e exportação; preservar preferências e escopo. |
| UI04 | Drawers e formulários | P1 | Uniformizar cabeçalho, ações, conteúdo, foco, acessibilidade, estados e comportamento mobile. |
| UI05 | Dashboards e relatórios | P1 | Ajustes finos de indicadores, gráficos, diagnósticos e drill-down; remover duplicidades, sem inventar métricas. |
| UI06 | Estados de interface | P1 | Uniformizar loading, erro, vazio, feedback e transições. |
| PERF02 | Performance e organização | P1 | Revisar carregamento sob demanda, consultas, renderizações, imports e código sem consumidores, com evidência. |
| ERP01 | Campos futuros de Separação | Dependente ERP | Confirmar campos de linhas, SKUs, unidades e início efetivo; manter indisponíveis até contrato real homologado. |
| ERP02 | Marcas dos produtos | P1 / dados reais | Validar produto_marca opcional com dados reais por empresa; não confundir fornecedor e marca nem inferir informação ausente. |
| CORE01 | Engineering Core | P1 | Conferir revisão vigente, reutilizar componentes oficiais, evitar estruturas paralelas. |
| QA01 | Homologação | P0 para merge | Rodada local integral ao fechar o lote: lint, typecheck, unitários, cobertura crítica, build, audit, E2E; auditoria visual desktop/mobile, claro/escuro, dados reais autorizados e isolamento. |

## Diretrizes
- Preservar a baseline já homologada; entregas maiores e coesas, sem refatorações paralelas.
- Priorizar ajustes finos de interface e organização, não expansão indiscriminada de funcionalidades.
- Separar pendências de produção de melhorias de código; OPS01 é requisito de deploy e não pode ser adiado por este backlog.
- Não habilitar CI remoto automaticamente; seguir validação local e registrar evidências por SHA.
- PR permanece em rascunho até implementação e homologação. Nenhum segredo, dado de cliente ou credencial na documentação.


## Ampliação aprovada — Mobile e PWA (17/12/2026)
Auditoria inicial da main d6dc7d8: SearchToolbar, DataFilterBar e ReportToolbar usam flex-wrap; ReportFilters já tem details; TableControls usa Radix Popover com rascunho, densidade e colunas; ReportTable usa TanStack e preferências por escopo; manifest ainda se chama Syspro ERP. PWA existente tem instalação, diagnóstico, aviso de build e worker network-only com apenas offline.html público em CacheStorage. Não recriar essas estruturas. IDs MOB preservam os IDs UI anteriores.
| ID | Entrega | Prioridade |
| --- | --- | --- |
| MOB01 | Toolbar adaptativa: busca primária, filtros e overflow; container queries quando úteis | P0 |
| MOB02 | Painel de filtros mobile com foco, safe area, aplicar/cancelar conforme semântica atual | P0 |
| MOB03 | Menu de ações secundárias, exportações e preferências sem duplicação de controles | P0 |
| MOB04 | Contagem de filtros efetivamente ativos | P0 |
| MOB05 | Resumo compacto do período e escopo aplicados, distinguir alterações pendentes | P0 |
| MOB06 | Remover títulos e descrições redundantes | P0 |
| MOB07 | Tokens de espaçamento e densidade por contexto | P0 |
| MOB08 | Cabeçalho compacto com contexto e navegação | P0 |
| MOB09 | Tabela responsiva, overflow restrito à região da tabela | P0 |
| MOB10 | Lista alternativa opcional usando mesmas linhas/colunas autorizadas e ordenação | P0 |
| MOB11 | Detalhes em drawer adaptativo, preservar ações e foco | P0 |
| MOB12 | Paginação compacta com contagem e navegação | P0 |
| MOB13 | Revisar navegação móvel existente, sem adicionar barra duplicada | P0 |
| MOB14 | Dashboard compacto sem remover contexto de indicadores | P0 |
| MOB15 | Gráficos e indicadores adaptativos, unidades e acessibilidade | P1 |
| MOB16 | Favoritos e recentes por usuário, revalidar permissões | P1 |
| MOB17 | Skeletons estáveis e estados de carregamento | P1 |
| MOB18 | Estados vazio, erro, offline e retry contextual | P1 |
| MOB19 | Tema claro/escuro e contraste | P1 |
| MOB20 | Preferências de densidade e visualização por usuário/escopo | P1 |
| MOB21 | Acessibilidade: foco, teclado, nomes e toque preferencial 44–48px | P0 |
| MOB22 | Sem overflow da página a 320 CSS px; exceção interna de tabela quando necessária | P0 |
| MOB23 | Teclado virtual, zoom, orientação e dvh | P0 |
| MOB24 | Formulários, selects, calendários e multisseleção adaptativos | P1 |
| PWA01 | Identidade Syspro Reports, preservar id/start_url/scope, arte oficial pendente | P0 |
| PWA02 | Consolidar detecção standalone existente | P0 |
| PWA03 | Safe areas e status bar, inclusive landscape | P0 |
| PWA04 | Ciclo de atualização worker, duas abas, sem reload automático | P0 |
| PWA05 | Aviso discreto de versão, distinguir build de worker | P0 |
| PWA06 | Offline, retorno da conexão e dados em memória desatualizados | P0 |
| PWA07 | Sessão, logout, troca de usuário/empresa e invalidação Query | P0 |
| PWA08 | CacheStorage somente offline público, sem dados autenticados persistidos | P0 |
| PWA09 | Instalação por capacidade e guia iOS/Android | P1 |
| PWA10 | Atalhos seguros a relatórios favoritos; avaliar limites de manifest | P1 |
| PWA11 | Web Share com canShare e download alternativo, preservar escopo | P1 |
| PWA12 | Restaurar rota permitida e contexto não sensível, validar sessão | P1 |
| PWA13 | Notificações gerenciais opt-in; estudo separado de permissões e privacidade | P2 |

### Abordagem técnica
Reutilizar Radix, Tailwind, Lucide e TanStack existentes. Sem nova biblioteca de UI ou PWA por padrão. Separar filtros da consulta (servidor, aplicar explícito) dos filtros de visão (local/imediato); não transformar mudança de layout em consulta automática. Não montar duas cópias ativas do mesmo formulário. Menu deve usar ações reais, nunca esconder a única opção acessível. Lista e tabela compartilham modelo, exportação, escopo e paginação; preservar preferências anteriores. Core recebe apenas abstrações validadas e reutilizáveis, sem dependência do ERP. Não promover mudanças no Core sem revisão da revisão oficial e contrato dos consumidores.

### Referências
- https://www.patternfly.org/components/toolbar/ e https://www.patternfly.org/components/overflow-menu/design-guidelines/
- https://www.w3.org/TR/WCAG22/ e https://www.w3.org/WAI/WCAG22/Understanding/reflow
- https://web.dev/learn/pwa/installation/ e https://web.dev/learn/pwa/update/

### Gate de homologação
Inventariar consumidores de SearchToolbar, DataFilterBar, ReportToolbar, ReportTable, TableControls, dashboard, app shell e exportadores. Piloto Participantes, depois migrar todos os relatórios e telas comerciais/financeiras aplicáveis. Testar 320/360/390/430px, tablet e desktop, temas e zoom, teclado e leitores de tela; filtros mantidos ao mudar viewport e cancelar sem alterar consulta. Testar exportação, isolamento, troca de sessão/empresa, offline/cache, atualização com duas abas, instalação e share em dispositivos físicos iOS/Android. Medir LCP <=2,5s, INP <=200ms, CLS <=0,1 como metas p75 em ambiente representativo, não como resultados já obtidos. Executar engineering:validate:full e E2E local com ambiente autorizado no fechamento do lote. Registrar evidências por SHA. Não fazer merge/deploy nem habilitar CI remoto nesta etapa.

### Progresso do lote funcional
- 33792f8: filtros responsivos, busca, agrupamento Participantes e gatilhos compactos.
- a62fb81: identidade PWA, AppShell, manifest e teste de contrato público.
- Lote seguinte: paginação, safe areas e avisos compactos; sem homologação executada.
- MOB01–05, MOB08, MOB12–13, PWA01/03/05/06: progresso parcial, não encerrados; restantes conforme backlog. Arte quadrada oficial pendente. Sem alteração de worker/cache, sem merge ou deploy.

### Ampliação da implementação
- MOB25/26: lista opcional em Participantes, ABC/XYZ e RFM; preferência opcional persistida no contrato existente, sem migration.
- MOB27/28/30: agrupamento inicial de ações, compactação de toolbar e gráficos de evolução/distribuição.
- MOB16: favoritos/recentes locais por usuário, somente IDs de rotas permitidas; links reconstruídos pelo contexto corrente. Não sincroniza entre dispositivos.
- MOB19/29: refinamentos de controles nativos e identificação. Auditoria visual geral pendente.
- PWA04/07/11: verificação do worker ao retornar/online, contexto Query separado por empresa, compartilhamento XLSX analítico. Cache offline público preservado. Testes de duas abas e troca de sessão pendentes.
- CORE01: toolkit fixado em 09d0402dd9de64b7ff2968612562ed9393af2bcf; main Core observada adba0cbf9ab63093b3ff82dd1cfe3fd6d98bbf3e. Não atualizar pin/lockfile antes de qualificar diferenças e consumidores.
- Todos os itens ainda sujeitos a homologação; nenhum merge ou deploy.

### Fechamento ampliado — revisão 17/12
- FINALUI01–05: disclosure responsivo da consulta principal em Relatórios; ações agrupadas no ReportTable; lista também em composição e comparativo. Resumo aplicado existente preservado; auditoria das demais telas pendente.
- FINALUI07: compactação dos gráficos avançados 360 e contenção das tabelas de apoio, sem alterações nas métricas.
- FINALPWA02: sinal de logout entre abas e limpeza de cache; exige testes de múltiplas abas e sessão expirada.
- FINALPERF01: carregamento eager dos logos no login; medir LCP e revisar duplicação por tema antes de fechar.
- FINALCORE01: comparação 09d0402...adba0cb indica 22 commits à frente, 10 arquivos alterados, concentrados em ferramentas de adoção, verificação e qualidade. Pin e lockfile preservados até qualificação local. Não declarar sincronizado.
- FINALUI06: identificar e unificar favoritos da tela de relatório e atalhos locais antes de persistência no servidor; não criar mais um armazenamento paralelo.
- FINALUI08, FINALPWA01/03 e FINALPERF02 permanecem abertos para auditoria e implementação. Nenhuma homologação executada.

### Fechamento — revisão após sincronização do Core
- FINALCORE01: c39e4c6 atualizou pacote e lockfile para adba0cbf9ab63093b3ff82dd1cfe3fd6d98bbf3e; instalação local reportada sem vulnerabilidades. Qualificação integral ainda pendente.
- FINALUI01–05: toolbars responsivas nos módulos operacionais; resumo do período efetivamente consultado em produção, financeiro, entregas e separação; lista opt-in para consumidores compatíveis.
- FINALUI08/FINALPERF02: cache manual do cliente e diálogo PDF legado excluídos; callbacks de exportação substituídos; tabela/lista não montam simultaneamente; arrays vazios padrão estáveis. Cache do servidor preservado.
- FINALUI06: favoritos persistidos no servidor; migração local e recentes separados. Concorrência entre dispositivos a homologar.
- FINALPWA01–03/FINALPERF01: worker em espera, eventos de sessão entre abas, diálogo compartilhado e logo institucional único. Testes físicos e medições pendentes.
- Revisão estática parcial por arquivos; não houve execução do compilador, auditoria integral de referências ou testes nesta rodada. Manter PR draft, sem merge/deploy; validar localmente em lote antes de aprovação.
