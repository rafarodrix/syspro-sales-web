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
Dashboard faturamento, notas, ticket and lucro bruto consume shared commercial observations. MetricTrace reuses Drawer and catalog; it receives applied company and period, not draft filters. Cost coverage is not source completeness. Sales links require server-derived sales permission; margin links remain disabled pending equivalent data scope. Team ticket uses a positive observed denominator, but grouped vendor documents can overlap and must not be assumed equivalent to company-wide ticket. Remaining commercial reports, full applied-filter context, catalog entries for other KPIs, browser focus/contrast and independent ERP/detail/export reconciliation remain pending. No homologation without CI and evidence.

## Rodada premium — preferências e consultas (Core c885e2b)
TABLECORE04/10/12: JSON inválido de preferência é falha de leitura explícita, não ausência nem autorização para sobrescrever. A restauração de visibilidade inválida usa defaults elegíveis, preservando pelo menos uma coluna quando houver colunas. Larguras não finitas têm fallback limitado. A fila de gravação existente preserva ordem por usuário/tabela; tokens por ciclo de carregamento e operação impedem que conclusões antigas alterem o status de um ciclo posterior, inclusive A→B→A. Não constitui controle otimista entre dispositivos: essa política permanece pendente de avaliação com SQLite real. Vendas explicita no-store no fetch; o cache de aplicação permanece no QueryClient e o cache autorizado do backend não é alterado. Testes de JSON e reconciliação adicionados, execução ainda pendente. Não declarar cobertura de integração ou homologação de navegação a partir de revisão estática.

## TABLE01–04 — refinamento premium
Preservadas chaves persistidas v3/v4. Identidade de hidratação usa ID explícito quando disponível e inclui ordenação inicial; fallback legado ainda exige inventário e migração. Painel fecha/remonta em mudança de identidade, restaura larguras em rascunho com Aplicar/Cancelar e mantém restauração geral explícita. Ordenação oculta permanece válida, porém indicada com ação para limpar; exportação sem colunas é bloqueada. Não há mudança na granularidade dos dados nem na persistência. Teste de IDs duplicados adicionado; execução e paridade de exportação ainda pendentes.
