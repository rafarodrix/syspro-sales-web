# Consolidação visual do Reports

Engineering Core é a referência normativa. Aplicar analytics-reporting e engineering-quality, mantendo marca, domínio, autorização e infraestrutura do Reports. Não descartar conhecimento anterior; migrar decisões que divergirem. Não instalar biblioteca por estética.

## Contrato por família de tela
- Analítica: PageHeader único; consulta e contexto aplicado; métricas essenciais; filtros locais; ReportTable, ações, totais e paginação; diagnósticos; glossário independente.
- Dashboard: visão geral, KPIs e gráficos com perguntas analíticas reais; drill-down para a coleção correspondente.
- Cadastros: cabeçalho, busca, inclusão, tabela, menu de ações por registro, Drawer de edição e confirmação destrutiva.
- Configurações: agrupamento lógico, controles inline, feedback de persistência e autorização.
- Login/setup: superfície compacta, identidade local, acessibilidade e estados reais.

## Entregas
| ID | Escopo | Prioridade | Evidência de aceite |
|---|---|---|---|
| UI01 | Cabeçalhos | P0 | Um h1; contexto não duplicado |
| UI02 | Filtros | P0 | Consulta aplicada distinta do rascunho; filtros locais sem refetch |
| UI03 | Paginação | P0 | 5/15/25/50/100; contagem e linhas coerentes; reset, persistência, sem recorte duplo |
| UI04 | Espaçamento | P0 | Tokens e hierarquia comum por família |
| UI05 | Métricas/totais | P0 | Reconciliação com coleção filtrada, sem duplicação |
| UI06 | Superfícies | P0 | Sem cards e títulos redundantes |
| UI07 | Colunas | P0 | Preferência isolada, restaurar padrão, pelo menos uma coluna |
| UI08 | Exportar | P0 | Menu único, coleção filtrada completa, erro explícito |
| UI09 | Feedback | P0 | Loading, vazio, erro, acesso negado, parcial distintos |
| UI10 | Responsividade | P0 | Sem overflow de página, região tabular identificada, toque e teclado |
| UI11 | Tokens | P0 | Auditoria estática e contraste renderizado nos temas |
| UI12 | Legado | P1 | Inventário de consumidores, migração e ausência comprovada de referências |
| UI13 | Homologação | P0 | Matriz de todas as rotas, visões e estados |
| UI14 | Aprendizado | P0 | Evidência e proposta de adoção no Core; sync fixado |

## Matriz de homologação
Inventariar rotas e permissões a partir do catálogo real de navegação e arquivos de rota, incluindo páginas não navegáveis, login, setup e administração. Não presumir que a lista de módulos seja exaustiva. Para cada rota, registrar SHA, viewport (320, 390, 768, 1366, 1920), tema efetivo claro/escuro e resolução do modo sistema, estados, teclado, screenshots e resultado. Em tabelas, usar coleção com mais de 100 registros; selecionar 5/15/25/50/100, verificar quantidade real e intervalo, última página, filtros, ordenação, navegação e reload, exportação de toda coleção. Testar paginação remota separadamente quando existir. Não usar dados de clientes como fixtures centrais.

## Sequência
1. Inventário de todas as rotas e consumidores de primitivas. Atualizar a distribuição do Core com lockfiles reais.
2. Correção funcional de paginação e preferências; testes de regressão.
3. Consolidar composição por família e migrar consumidores, sem variantes concorrentes.
4. Revisar tokens, contraste, estados, exportação e responsividade.
5. Remover legado comprovado e homologar integralmente; registrar aprendizados no Core.

Status inicial: branch fix/report-ui-pagination contém correções de paginação e composição de Compras, ainda sem reprodução de navegador. Sync, auditoria integral, testes, build e cobertura de rotas permanecem pendentes. A matriz é critério de aceite, não evidência executada.

## Evolução REP02–REP03
- Hook de paginação local delega ao motor compartilhado, preservando tamanhos positivos personalizados e reset ao alterar tamanho.
- Preferência de ordenação salva exige coluna com função de valor; identidade estável e isolamento de tabelas standalone ainda exigem inventário e testes.
- Testes de limites adicionados; execução, inventário completo de consumidores e homologação de navegador pendentes. Não constitui aprovação de merge.

## REP03–REP07 — rodada de infraestrutura
- Preferência standalone usa identidade autenticada e ID explícito; chaves antigas compartilhadas não são migradas, pois não há prova de proprietário. ReportContext mantém escopo existente e prioriza ID explícito quando fornecido. Migração dos consumidores de títulos pendente.
- Restauração inclui tamanho, ordenação, densidade e colunas; controles de preferência bloqueados durante carregamento. Validar troca de conta e hidratação em navegador.
- CSV: serialização pura reutilizada pelo download, com testes de conteúdo. ExportarVisao rejeita coleção vazia, dimensão divergente e valor numérico não finito. Testes PDF e execução de todos os gates pendentes.
- globals.css já declara cores completas OKLCH; auditoria dos consumidores e catálogo de paletas ainda pendentes. Provider next-themes permanece único.

## Rodada premium — ergonomia adaptativa
Base: 05d0cd8 (Core c885e2b). Preservar identidade, APIs, preferências e componentes existentes. A largura do viewport não identifica o dispositivo de entrada: usar any-pointer: coarse nas primitivas compartilhadas para manter alvos de 44 px mesmo em tablets ou dispositivos híbridos; fonte de 16 px nos controles de entrada por toque. Manter densidade desktop com ponteiro preciso. Referências: https://tailwindcss.com/docs/hover-focus-and-other-states#pointer-and-any-pointer e https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/any-pointer. A matriz de período mobile deve verificar tamanho e fonte computados; desktop, demais rotas, dispositivos físicos e regressão de layout permanecem sujeitos a homologação. Nenhuma nova dependência.


## Consolidação Reports/Core — detalhes e responsabilidade por página

Base: Reports `a00c081` com revisão Core fixada em `c885e2b` (igual à main do Core no início desta frente). Não é necessária nova sincronização de arquivos gerenciados para estas mudanças.

| ID | Entrega | Situação |
| --- | --- | --- |
| COREUX01 | Dashboard executivo e Central exclusiva, inclusive exportação | Implementado; validar |
| COREUX02 | DetailDialog reutilizado por tabelas, margens, diagnóstico e rastreabilidade de métricas | Implementado; validar |
| COREUX03 | Remover controles/destaques repetidos | Implementado; validar |
| COREUX04 | Expor ordenação por coluna oculta na visualização em lista | Implementado; validar |
| COREUX05 | Eliminar regras locais contraditórias sobre navegação e detalhes | Implementado; validar |
| COREUX06 | Homologar foco, Escape, tema claro/escuro, contraste e reflow em Chromium/WebKit | Pendente |
| COREUX07 | Reconciliar lista, tabela, PDF/XLSX, totalizadores e desempenho em navegador | Pendente |
| COREUX08 | Avaliar preferências/visões salvas, isolamento e persistência sem duplicar o motor | Pendente |
| COREUX09 | Revisar cache/invalidação, PWA, permissões e gates consolidados com evidências | Pendente |

Inventário de consumidores: Vendas, Oportunidades, Fornecedores, Curva ABC, ABC/XYZ, Participantes, RFM e Configuração de servidores. Modais também substituem o drawer de consulta de produto em Margens, rastreabilidade e diagnóstico de conexão. Gavetas de filtros, navegação e edição permanecem; expansão inline simples é permitida. Sem novas dependências ou mudanças de fórmulas de custos. Execução dos testes ainda pendente.


## COREUX — continuação: rodapé e ações complementares

- COREUX06/10/12: ergonomia dos seletores de visão, paginação e ações de rodapé; posicionamento adaptativo sem overlay, sem linhas esticadas. Matriz completa de temas, contraste e PWA ainda pendente.
- COREUX07/11: contagem mantém o intervalo do motor existente; nenhum seletor se todas as opções são equivalentes. Ao filtrar, guardar o tamanho anteriormente escolhido; ao ampliar resultados, restaurar os controles. Totais monetários permanecem adjacentes aos dados. Opt-in `preencherAltura` aplicado às tabelas principais da Curva ABC; outras visões exigem inventário estrutural para não deslocar tabelas secundárias.
- COREUX08: eliminar estrela redundante no cabeçalho; manter favoritos já gravados e comando de navegação. Preferências de tabela no servidor não equivalem a salvar a dimensão (Itens/Fornecedores/ABC-XYZ), detalhamento ou filtros da rotina; não declarar essas preferências de visão homologadas.
- COREUX10/11: `ReportFooterContext` é o ponto único das ações Ajuda e definições + Análise complementar. Nenhuma fórmula, exportador, API ou persistência alterada.
- COREUX09/13/14: segurança/cache, desempenho real e reconciliação com ERP continuam pendentes, tal como paridade completa de PDF/XLSX e testes de isolamento do COREUX07/08.
- Evidências preparadas: regressão unitária de limites e E2E de ABC/Compras em Chromium e WebKit, incluindo disposição, foco, recuperação dos controles, toque e reflow. Ainda não executadas.


## COREUX — revisão dos gráficos do Dashboard

COREUX06/11/12/13: evolução diária com escala e datas coerentes, seleção acessível, composição de pagamentos válida, sparklines leves, tabelas de dados sob demanda e cálculo de detalhes apenas na rotina que os utiliza. Vista avançada prioriza rentabilidade, sem gráfico concorrente de receita. COREUX08: métrica de rentabilidade persistida com fallback compatível. COREUX07/14: ajustes dos detalhes de pagamentos e cobertura de custo não substituem homologação PDF/XLSX nem conciliação ERP. Regressões preparadas, execução consolidada pendente. Sem novas dependências.

### COREUX08/10/11: organização transversal dos relatórios

- Preferência explícita de dimensão e detalhamento em ABC, Fornecedores, Clientes, Vendedores, Departamentos, Geográfico, Financeiro e Margens, além do agrupamento de Sazonalidade, por conta/relatório/campo, usando o mecanismo local existente. Valores inválidos retornam ao padrão, sem apagar preferências de colunas/favoritos. Navegação de drill-down é temporária; filtros explícitos de entrada têm precedência sobre a visão salva, sem substituí-la. Storage bloqueado mantém funcionamento na sessão. Sincronização entre dispositivos e homologação de isolamento continuam pendentes.
- Aplicar o rodapé de paginação adaptativo às tabelas das visões principais de relatórios, inclusive comparativos, composição, detalhes principais, ABC/XYZ e Participantes. Tabelas secundárias em detalhes e outros contextos conservam seu próprio fluxo; agregados ficam junto aos dados. Remover seletor de métrica de Sazonalidade que não alimentava gráfico nem tabela. Verificar geometria de cada visão na validação final.
- Sem alteração de fórmulas ou APIs. Regressões preparadas para restauração de dimensão/detalhamento e validação de IDs. Testes não executados.


## COREUX — nova rodada: consultas e desempenho

Base main `efd2f72`. O sintoma relatado é a consulta repetida na navegação. A inspeção encontrou dois caminhos concorrentes: carga de vendas no Server Component a cada visita e QueryClient recriado pelo AppShell de página/empresa. A solução reutiliza o TanStack Query 5, sem mudar TTL ou introduzir persistência de dados privados.

| ID | Entrega | Aceite / situação |
|---|---|---|
| CACHE01 / COREUX09 | QueryClient no layout, com escopo de sessão/perfil/empresas/configuração | Implementado; testar revogação, configurações, logout e troca A→B→A |
| CACHE02 / COREUX13 | Uma consulta de base por empresa + período (Dashboard, Oportunidades, Vendas e Relatórios) | Implementado; comparar contagem HTTP, chamadas ERP, bytes RSC e tempo no navegador |
| CACHE03 / COREUX09 | Recorte aplicado preservado; chaves normalizadas; atualização explícita e Margens independente | Implementado; verificar comparação e erro de autorização |
| CACHE04 / COREUX09 | Inventariar cache e invalidação de Compras/Kardex, Estoque, Financeiro, Entregas, Separação e ABC/XYZ | Pendente; não mesclar bases com semântica distinta nem invalidar indiscriminadamente |
| COREUX06 | Temas, tokens e contraste | Pendente homologação |
| COREUX07 | Paridade tabela, lista, PDF e XLSX | Pendente |
| COREUX08 | Persistir preferências de visão no servidor (entre dispositivos) | Pendente |
| COREUX12 | Teclado, toque, mobile/PWA | Pendente homologação |
| COREUX13 | Medir desempenho real de consultas e cálculo analítico | Pendente medição; implementar a partir de evidências |
| COREUX14 | Conciliação dos indicadores com Syspro | Pendente; aquisição e reposição permanecem distintos |

Cache de servidor existente continua autorizado, limitado e com TTL próprios; nenhum novo banco/cache externo. O objetivo com a fixture de navegação é duas requisições de vendas (período atual + anterior) na primeira abertura e zero requisições adicionais ao alternar Dashboard → ABC → Clientes → Vendas → Oportunidades dentro da validade; atualização explícita do mesmo recorte deve consultar novamente. Isso é um **critério de teste, não uma medição realizada**. Preparados testes unitários de identidade, erros, normalização, reuso e regressão E2E. Validação consolidada, build, medição real e QA com ERP ainda não executados.

- Otimização adicional de transporte: o consumidor oficial solicita `somenteDados:true` em `/api/vendas`, omitindo o resumo redundante calculado no servidor e conservando o payload legado por padrão. A base, regras de negócio e autorização permanecem iguais. Uma negativa 401/403 de vendas limpa o cache da sessão e solicita nova entrada autorizada; homologar em navegador. Não alegar ganho de latência sem medir.

## Faixa única de indicadores por visão (COREUX06/10/11/12)

- Em `/relatorios`, a visão ativa é proprietária dos indicadores e os apresenta no slot logo após a consulta, antes das ações e dos resultados, utilizando `ReportIndicators` e `MetricsStrip`. Não empilhar panorama de período, indicadores da dimensão e comparativos. Visões filhas devem publicar apenas quando ativas (inclusive quando mantidas montadas para preservar estado).
- Priorizar até quatro métricas pertinentes: uma linha em desktop, grade adaptativa no celular, sem rolagem horizontal de indicadores. Manter valores completos, definições, cobertura de custo e rastreabilidade disponível. Indicar universo do período versus recorte filtrado; não somar quantidades de unidades incompatíveis nem apresentar margem inexistente como zero.
- Consolidação multiempresa fica recolhida inicialmente; continua acessível sem consumir a área principal. Contagem/paginação e totalizadores próprios das tabelas permanecem em seus locais; diagnóstico complementar continua no rodapé.
- Itens: faturamento, margem e produtos distintos; departamentos/marcas: contagem e líder da dimensão; outras visões escolhem métricas próprias de frequência, RFM, classes, geografia, sazonalidade, fornecedores, pagamentos, documentos, margens e comparativos. Os cálculos de custo continuam usando reposição; não há nova consulta para a faixa.
- Regressão de geometria desktop, troca de dimensão e ausência de rolagem horizontal no móvel preparada. Build, testes, validação de fórmulas contra o ERP e homologação visual ainda pendentes.

## COREUX09/13 — compartilhamento operacional

- Dashboard, Oportunidades, Compras e detalhe Estoque do produto usam a mesma resposta autorizada de Compras (empresa + período). Alvo de cobertura é cálculo de apresentação, não parte da chave de transporte. Entregas 360 e a rotina Entregas usam a mesma chave. Separação continua independente: a API remove nome/id do entregador e horários protegidos conforme a visão.
- Financeiro 360 e rotinas Pagar/Receber reutilizam a projeção autorizada de mesmos empresa, janela efetiva, categoria e situação. Alterar situação pode requerer outra resposta HTTP, mas não força a base financeira no ERP; enviar todos os títulos por padrão aumentaria o payload. Janela padrão tem datas explícitas derivadas da mesma função do backend. Kardex (código auxiliar + período) e Produção também usam QueryClient da sessão. Não consultar automaticamente telas que anteriormente exigiam Consulta.
- Primeiro clique de consulta e mudanças de recorte aproveitam resultado ainda válido. Repetir o recorte aplicado força atualização. Atualizar pedidos/títulos invalida também projeções irmãs da mesma fonte e recorte sem expor dados de outra visão. 401/403 locais limpam cache e solicitam nova entrada; 401/403 de integração retornam erro de integração, não de autenticação local. A validade dos domínios operacionais respeita o TTL existente no servidor (10s pedidos, 20s estoque/compras, 30s títulos/produção); não aumentar TTL de vendas nem armazenar dados privados em disco. Removido cache derivado de Visão 360, sem duplicar base; dados comparativos ou devoluções continuam fontes próprias.
- O cache servidor coalesce atualizações forçadas simultâneas da mesma chave; uma forçada pode substituir uma normal em andamento sem permitir gravação obsoleta. Horas do Kardex e pedidos passam o sinal da consulta compartilhada ao upstream. Evento estruturado `syspro_cache_load` mede a duração do carregamento real com domínio e sucesso, sem payload, credenciais ou chave de cache.
- Aceite preparado: dentro da validade, Dashboard → Compras → detalhe de produto não acrescenta chamada equivalente, Entregas 360 → Entregas não consulta novamente; nova janela e outra empresa têm identidade distinta; atualizar explicitamente adiciona uma chamada e preserva outras empresas. Medir requests por domínio, duração de cache miss e latência de navegação em ambiente local autorizado. Regressões unitárias e E2E preparadas, não executadas neste ambiente. Não confundir fixture com medição de tempo real ou homologação no Syspro.
- Atualizar explicitamente o Dashboard não precisa disparar vendas novamente por meio de Compras: a atualização operacional solicita reaproveitamento da base de vendas recém-obtida (cache servidor válido; se ausente, a origem é consultada). Uma atualização independente em Compras continua forçando suas fontes. A opção controla reuso, nunca autorização.

## PR #39 — revisão de interface e apresentação autenticada

Base `f6f37c9`; Core fixado em `c885e2b`. A ausência de CLEAN01–CLEAN09 já foi constatada na árvore recebida: somente `criarItensPanoramaPeriodo`, toolbar/filtros, gráficos de barras, hook de logout e glossário permaneciam ativos. Corrigidos os apontamentos obsoletos da skill e do catálogo local; nenhuma cópia gerenciada modificada. Preservados aliases históricos de colunas, favoritos, acessibilidade e exportadores especializados.

- UI01–05/08/11: Financeiro, Produção, Separação e Kardex usam a faixa compacta; Financeiro adapta indicadores e filtros ao modo **aplicado**, não ao rascunho. Ranking de saldos, operadores e tempos ficam na análise complementar; operações e contagens continuam explícitas. Vendas deixa de repetir a contagem na consulta; Entregas elimina contêiner vazio do aviso de lançamentos. Indisponibilidade de rota não é vazio legítimo.
- UI06: PDF, XLSX, CSV e exportação especializada de Financeiro/Produção já eram providos pelo ReportTable no HEAD inicial; manter ambos os contratos, sem substituir campos específicos. Paridade do conteúdo exportado ainda requer teste renderizado.
- UI07: dimensão/detalhamento/agrupamento dos nove relatórios comerciais e opções do Dashboard passam a usar a persistência autenticada de preferências existente. Chaves/valores allowlisted, sem dados analíticos; primeira criação não sobrescreve destino, origem local preservada; gravação condicionada aos bytes previamente lidos; conflito ou indisponibilidade é explícito. Navegação contextual/comparativo continuam transitórios. Preferências XYZ, ordenação/indicador comparativo, filtros de Participantes e outros controles locais específicos ainda exigem análise de escopo e migração própria.
- UI09–11: ajustes de alvos touch nas ações alteradas; temas, navegação, PWA, matriz de 32 combinações e WebKit ainda exigem homologação.
- UI12: CLEAN01–09 não foram reintroduzidos. `legacyPreferenceId` permanece compatível e não deve ser removido por busca nominal.

Evidência neste ambiente descartável: Node 24.24.0/npm 11.21.3 (projeto exige Node 26.15+/npm 12.2.3+); instalação do lock sem alterações; Prisma 7.10.1 gerado; lint inicial sem erros (warning de directive removido); typecheck e 700 testes unitários aprovados; cobertura crítica agregada 94,16% statements / 88,16% branches / 98,21% functions / 96,27% lines; build Next 16.5.3 concluído após reconstruir o SQLite nativo. Auditoria de Radix limpa. Toolkit do Core indisponível por autenticação Git; downloads Playwright bloqueados (HTTP 403); tentativa de Chromium do sistema falhou antes de iniciar o servidor por EPERM no socket do tsx. Teste de duas sessões de navegador adicionado, ainda não executado. Não há evidência de homologação real/ERP, scorecard nem autorização de merge.

## Fechamento FINAL01–FINAL08 (PR #39)

- XYZ, comparativos dimensionais e Participantes: sincronização autenticada por relatório, dimensão e conjunto canônico de empresas; conferir perfil, empresas ativas e vínculo antes de acessar a preferência. O legado local é preservado e migrado somente quando o destino está ausente. Conflitos não sobrescrevem a versão do servidor. Uma seleção histórica que não pode ser autorizada ou excede o limite continua local, restringindo o resultado em vez de ampliar silenciosamente o filtro.
- XYZ aguarda a preferência antes da consulta independente do histórico (8/12/26 semanas). Participantes mantém filtros ausentes do período e permite limpá-los explicitamente. Preferências de navegação explícita permanecem transitórias.
- Dashboard: indicadores complementares de eficiência passam ao diagnóstico avançado; Central de Oportunidades sinaliza carteira individual ainda não confirmada como parcial. Rodapés permitem quebra de informações no mobile. Curva ABC analítica separa unidade e quantidade para preservar a semântica de PDF/Excel e valores numéricos no XLSX.
- FINAL06–08: a matriz de aparência de 32 combinações, testes de navegador e scorecard existentes continuam sendo os gates; validar no runtime do projeto (Node 26.15+/npm 12.2.3+). Não considerar fixture como homologação do ERP, nem ausência de execução como aprovação.

### Correções da validação FINAL (18/12/2026)

- Consulta, seletores e filtros aguardam hidratação; seletores persistentes aguardam a resolução da preferência antes de aceitar alterações; diálogos de linha preservam a identidade do recorte e devolvem foco ao acionador.
- A auditoria associa SearchToolbar ao DataFilterBar, wrapper real de pesquisa. O contrato visual abre o painel de filtros do Kardex em viewport móvel antes de medir o campo. O teste de clientes usa o seletor nativo móvel, preservando as mesmas verificações de conteúdo.
- Reexecutar os gates na revisão corrigida; resultados do candidato anterior não equivalem a aprovação do novo HEAD.
