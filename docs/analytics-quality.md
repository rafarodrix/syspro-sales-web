# Analytics quality — Engineering Core adoption

The existing docs/design-system.md remains the local source of truth. Reuse PageHeader, SearchToolbar, ReportTable, MetricsStrip, FeedbackState and ExportDropdown; do not create competing components. Preserve Radix, Recharts and the existing Next.js / Prisma / SQLite architecture. The browser never calls the Syspro API directly.

## Source audit
The configuration tools/engineering/source-audit.json targets src and existing semantic tokens. No exclusions. It requires a reviewed and pinned Engineering Core revision exposing audit-source; the currently pinned 57aa157 revision has not been upgraded in this change. After central release and consumer sync, execute:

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
3. Pilot dashboard and sales, compare before/after screenshots, then migrate remaining reports.
4. Remove unused components only after reference and behavioral verification.
