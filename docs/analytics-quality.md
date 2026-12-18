# Analytics quality — Engineering Core adoption

Engineering Core is the normative source for shared visual architecture, quality, accessibility and evidence. The analytics-reporting profile specializes it. docs/design-system.md owns local brand, tokens and product-specific implementation; historical decisions are retained as evidence, not competing standards. Resolve conflicts through an explicit migration decision; preserve business semantics and authorization. Reuse PageHeader, SearchToolbar, ReportTable, MetricsStrip, FeedbackState and ExportDropdown; do not create competing components. Preserve Base UI, Recharts and the existing Next.js / Prisma / SQLite architecture; Radix references in historical records do not authorize restoring the old primitive library. The browser never calls the Syspro API directly.

## Source audit
The configuration tools/engineering/source-audit.json targets src and existing semantic tokens. No exclusions. It requires a reviewed and pinned Engineering Core revision exposing audit-source; the current pinned revision is c885e2bd0b19c4e4a251e54dd7ec13e14a37aa1f (engineering.config.json and isolated npm lock); validate the installed revision and execute:

```sh
node tools/engineering/node_modules/@engineering-core/toolkit/bin/engineering.mjs audit-source tools/engineering/source-audit.json
```

Record findings and correct violations in their owning components; do not suppress the audit or claim success before execution. CSS print colors are outside the current TS/JS heuristic and require separate review. Confirm token aliases resolve, including superficie, and test chart contrast in both themes.

## Acceptance gates
- Dashboard, sales and representative report: desktop and 390x844 mobile, light and dark, keyboard focus, no duplicated headers or KPIs.
- Preserve applied company and date context across detail and export; draft filters must not masquerade as applied filters.
- Compare KPI values against filtered detail and export, including zero, unavailable and partial results. Verify cross-company denial server-side.
- Export full filtered dataset, not just displayed page; preserve existing ReportTable contract.
- Run engineering:validate:full and Playwright in an isolated checkout. Record actual revision, commands and results. Do not mark as homologated until observed.

## Sequence
1. Review Core analytics-reporting profile and pinned distribution update (separate change).
2. Run source audit and inventory component usages, then fix tokens and duplicate implementations.
3. Inventory every route and view, compare against the common composition contract, then migrate all affected consumers by component family; pilot only to verify the shared change.
4. Remove unused components only after reference and behavioral verification.

## Analytics Core 7307e58 adoption
Recharts remains the selected library; existing SVG/HTML renderers are inventoried (`sales-charts`, `pie-chart-card`, `ranking-card`, `analytics/grafico`). Consolidation requires behavior parity and synthetic benchmarks; do not replace renderers without evidence. Initial change adds an equivalent accessible trend table, linear interpolation for shared charts, theme-aware tooltip text, and awaits PDF generation before reporting success. No comparison period is declared in dashboard PDF context when comparison is unavailable. Remaining gates: metric contract catalog, server aggregation feasibility, applied filter drill-down parity, missing/partial coverage, renderer benchmark at 30/365/1000/10000/50000 points, browser accessibility and export reconciliation. No tests or benchmark executed in this remote edit.

## ANA01–ANA08 — primeira rodada de contratos
Catálogo inicial de quatro métricas e tipos de observação/cobertura em analytics-contract.ts; não substitui cálculos vigentes. A política de ticket sem denominador ainda precisa migrar do zero legado para ausência. Comparação diária não preenche com zero dias sem correspondente anterior. Drill-down do dashboard inclui período aplicado, empresa e filtro permitido; cidade não tem consumidor comprovado e fica sem link. Validar destinos, autorização e reconciliação no navegador. Benchmark de renderização e contraste computado ainda não executados. Não inferir cobertura completa de uma resposta bem-sucedida.

## Rodada integrada ANA01–ANA08
Catálogo inicial ampliado com rentabilidade e compras/estoque; metadata não substitui motor. Contrato diário declara cobertura desconhecida. Ticket sem denominador e comparação de lucro com cobertura não completa são suprimidos no KPI; motor diário legado permanece pendente. Tabela acessível compartilhada para gráficos e rankings; tooltip compartilhado em Recharts. Renderizadores SVG não removidos sem benchmark/paridade. Testes e auditoria de navegador pendentes.

## REP20–REP24 — stabilization and reconciliation
- CI runner pinned to Ubuntu 24.04 because Playwright 1.56.1 rejected Ubuntu 26.04. Browser execution must be confirmed on the new HEAD.
- Core revision 7307e58 is aligned with main at review time; source audit and full validation still require execution in an authenticated checkout.
- Reconciliation contract compares independent ERP and Reports observations only when metric, formula version, company, applied period, timezone, filter identity and complete coverage agree. Document counts require exact equality; other metrics initially use 0.01 in their declared unit. This tolerance is provisional and must be reviewed by metric before production adoption.
- For each authorized company, capture an independent ERP export/report, exact period and filters, source/version, coverage and rounding policy; compare faturamento, notas, ticket, margin and cost coverage against Reports and full filtered export. Record expected, observed, difference, outcome and evidence. Include empty, partial, unavailable, returns and multiple-company denial cases. Do not store customer identifiers or raw customer records in Git.
- Synthetic tests do not establish ERP parity. Actual ERP reconciliation and browser validation remain pending. Do not mark REP24 complete without independent authorized ERP evidence.

## REP21.4–REP24.1 — follow-up
- Normalize global alert priority bands 100–199, 200–299 and 300–399, with deterministic ID tie break. Legacy attention maps to medium, informational to low; domain-specific materiality still requires review.
- Explicit comparative availability gates comparative alerts; an available empty prior period does not establish a growth baseline. Source coverage is not inferred from HTTP success.
- Executive ticket uses shared observed-ratio contract. Remaining consumers require inventory and migration.
- Explicit provisional metric tolerances: BRL, percentage points and days 0.01; quantities 0.000001; documents exact. Synthetic tests cover representative metric IDs, not independent engine reconciliation.
- CI run 47517950930 installed Chromium successfully; 31 E2E passed, 7 failed, 1 flaky. Browser failures and central source audit remain unresolved. Do not mark merge ready or ERP parity established.

## ENG09–TRACE05 — KPI trace pilot
Dashboard faturamento, notas, ticket and lucro bruto consume shared commercial observations. MetricTrace reuses the centered DetailDialog and catalog; it receives applied company and period, not draft filters. Cost coverage is not source completeness. Sales links require server-derived sales permission; margin links remain disabled pending equivalent data scope. Team ticket uses a positive observed denominator, but grouped vendor documents can overlap and must not be assumed equivalent to company-wide ticket. Remaining commercial reports, full applied-filter context, catalog entries for other KPIs, browser focus/contrast and independent ERP/detail/export reconciliation remain pending. No homologation without CI and evidence.

## Rodada premium — preferências e consultas (Core c885e2b)
TABLECORE04/10/12: JSON inválido de preferência é falha de leitura explícita, não ausência nem autorização para sobrescrever. A restauração de visibilidade inválida usa defaults elegíveis, preservando pelo menos uma coluna quando houver colunas. Larguras não finitas têm fallback limitado. A fila de gravação existente preserva ordem por usuário/tabela; tokens por ciclo de carregamento e operação impedem que conclusões antigas alterem o status de um ciclo posterior, inclusive A→B→A. Não constitui controle otimista entre dispositivos: essa política permanece pendente de avaliação com SQLite real. Vendas explicita no-store no fetch; o cache de aplicação permanece no QueryClient e o cache autorizado do backend não é alterado. Testes de JSON e reconciliação adicionados, execução ainda pendente. Não declarar cobertura de integração ou homologação de navegação a partir de revisão estática.

## TABLE01–04 — refinamento premium
Preservadas chaves persistidas v3/v4. Identidade de hidratação usa ID explícito quando disponível e inclui ordenação inicial; fallback legado ainda exige inventário e migração. Painel fecha/remonta em mudança de identidade, restaura larguras em rascunho com Aplicar/Cancelar e mantém restauração geral explícita. Ordenação oculta permanece válida, porém indicada com ação para limpar; exportação sem colunas é bloqueada. Não há mudança na granularidade dos dados nem na persistência. Teste de IDs duplicados adicionado; execução e paridade de exportação ainda pendentes.

## TABLE01 — inventário e migração compatível (17/12/2026)
Revisão de todos os arquivos TSX em src no HEAD 93f212f: 38 instâncias de ReportTable, 18 sem ID explícito. Além destas, comparativo derivava ID do rótulo; produtos por dimensão e notas compartilhavam identidade com texto/nome de exportação. IDs existentes que não dependiam de título são mantidos. ReportTableFrame é estrutura de detalhe, não possui preferências próprias.

| Família | ID canônico | Identificador histórico (alias) |
| --- | --- | --- |
| Clientes | clientes-ranking, clientes-frequencia | Ranking de clientes; Frequência por cliente |
| Curva ABC | abc-produtos, abc-fornecedores, abc-xyz | Curva ABC de produtos; Curva ABC de fornecedores; Matriz ABC/XYZ de vendas observadas |
| Departamentos | departamentos-marcas, departamentos-produtos, departamentos-resumo | Marcas; Produtos vendidos — Sintético; Departamentos |
| Financeiro | financeiro-pagamento, financeiro-documento | Forma de pagamento; Documento fiscal |
| Fornecedores | fornecedores-carteira, fornecedores-itens | Carteira completa de fornecedores; Itens vendidos por fornecedor |
| Geográfico | geografico-uf, geografico-cidade | Resumo por UF; Resumo por cidade |
| Margens | margens-produto, margens-faixa | Margem por produto antes e depois das devoluções; Margem por faixa de margem |
| Sazonalidade | sazonalidade-mes-dia, sazonalidade-dia-semana, sazonalidade-quinzena | Sazonalidade por mês · dia; Sazonalidade por dia da semana; Sazonalidade por quinzena |
| Evolução | sazonalidade-evolucao-mensal, sazonalidade-evolucao-diaria | Evolução mensal; Evolução diária |
| Vendedores | vendedores-resumo | Resumo por vendedor |
| Comparativos | comparativo-{dimensaoId}-{metrica} | comparativo-{rótulo histórico exato}-{metrica} |

Migração sob demanda: ler canônico primeiro; se inexistente, ler alias no mesmo escopo e conta, validar schema e copiar com create em chave composta única. Em conflito P2002, retornar a preferência concorrente; erro de leitura ou JSON inválido não vira ausência. Origem preservada para compatibilidade; não há migração de schema, deleção ou sincronização bidirecional com versões antigas. Notas e produtos por dimensão preservam exatamente seus identificadores anteriores, agora desacoplados de exportação/rótulo. Configurações locais do comparativo continuam usando o identificador histórico congelado para manter compatibilidade; não são a persistência do DataTable. O contrato não altera a granularidade existente do escopo de relatórios (inclui aba e recorte unidade/consolidado). Não importar dados de localStorage históricos sem comprovar proprietário.

Ajuste visual: alias de superfície rebaixada padroniza cabeçalho normal/fixo; indicadores de ordenação permanecem visíveis e alça de largura ganha alvo de 24px, marca visível e foco pelo token ring. Não alterar identidade institucional ou tokens de domínio. Contraste computado em cada combinação de base/paleta e temas, teclado, toque e E2E ainda exigem homologação. Testes adicionados para precedência, migração, autorização, falhas, concorrência simulada e chaves; não se declara execução de Vitest, typecheck ou build neste ambiente.

Evidência desta rodada: inventário estático confirmou 38/38 instâncias com ID explícito, seis consumidores comparativos com ID de dimensão; cinco asserções isoladas da função de chaves aprovadas em Node 24.24.0 (não equivale ao Vitest/Node 26 do projeto). Estimativa matemática de contraste dos tokens OKLCH opacos, com conversão para sRGB linear e clipping, em 32 combinações de modo/base/acento: texto de cabeçalho mínimo 16,53:1, texto secundário 5,34:1, ring contra superfície rebaixada 5,14:1 e botão primário/foreground 5,41:1. Não substitui contraste computado no navegador, composição de estados, matriz real de CSS e teste de foco. Checkout e dependências do projeto indisponíveis neste ambiente; validação completa continua pendente.

## Contrato de custos do Syspro — 17/12/2026
A regra específica do produto foi registrada em docs/custos-syspro.md e nas duas skills locais pertinentes. Estoque gerencial, alertas e Visão/Produto 360 priorizam reposição; aquisição permanece referência de compra sem fallback. Compras exclui receita sem CMV estimado do lucro/margem consolidada; estoque negativo não reduz capital. CATÁLOGO de métricas inclui bases distintas e explicita estimativa. CSV de Compras declara a base de cada custo e acrescenta CMV gerencial; consumidores externos que dependerem dos nomes/posições anteriores precisam adaptar o mapeamento. Fornecedores usa a mesma base de custo convertido e receita coberta em detalhe e agregado. Aprovadas 16 asserções isoladas em Node 24; Vitest, typecheck, build, E2E e reconciliação ERP continuam pendentes. Nenhuma migração de banco ou mudança no Engineering Core.

## Homologação FINAL — conciliação com Syspro
Executar em ambiente de homologação autorizado, com acesso somente de leitura. Fixar empresa/CNPJ, recorte e parâmetros de emissão; comparar com relatórios independentes originados no ERP. Conferir receita líquida, documentos por identidade, clientes identificados, ticket, itens por dimensão, custo de reposição e cobertura (não aplicar impostos novamente); incluir devoluções, custo ausente, unidade distinta e duas empresas com códigos coincidentes. Conferir valores em BRL a R$ 0,01 e percentuais à precisão exibida, justificando diferenças de arredondamento. Quantidades de documentos devem ser exatas para a chave fiscal disponível. Estoque, compras, pedidos e financeiro devem ser conciliados em seus relatórios específicos; saldo atual não representa situação histórica. Não registrar dados pessoais, credenciais ou documentos reais no repositório. Registrar evidência agregada com SHA, recorte, diferenças, critérios, estados indisponíveis e aprovação. Não executado nesta rodada; não declarar fechamento de FINAL08 sem a prova.
