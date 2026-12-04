---
name: syspro-reports-design-system
description: Use when building or changing UI in SysproERP Reports (layout, table, filter, metric, empty state).
---

# Design System — SysproERP Reports

Referência normativa transversal: **Engineering Core**, especialmente engineering-quality e o perfil analytics-reporting. `docs/design-system.md` define a identidade e a implementação local. Esta skill orienta a adoção; divergências históricas exigem decisão explícita de migração, sem descartar conhecimento ou semântica de negócio.

Referência de **arquitetura visual**: Engineering Core. Aprendizados do AutoCar e demais consumidores são incorporados por governança central. Identidade é **Trilink Reports** — não copiar cores, CSS ou bibliotecas do AutoCar.

## Antes de criar componente

Pergunte: **já existe um componente com esse papel?** Catálogo oficial:

| Papel | Use |
| --- | --- |
| Cabeçalho de página | `components/ui/page-header.tsx` |
| Barra de consulta/filtros | `components/ui/search-toolbar.tsx` |
| Filtros secundários | `components/ui/filtros-popover.tsx` |
| Chips de filtro ativo | `components/ui/filtros-ativos.tsx` |
| Tabela de relatório | `components/relatorios/report-table.tsx` |
| Métrica de topo | `components/analytics/metrics-strip.tsx` |
| Faixa de resumo | `ReportMetricStrip` (`relatorios/report-toolbar.tsx`) |
| Alternar visão | `relatorios/report-view-toggle.tsx` |
| Filtro de campo | `relatorios/filtro-relatorio.tsx` |
| Busca na tabela | `components/data-filter-bar.tsx` |
| Período | `components/date-range-filter.tsx` |
| Vazio/erro | `components/feedback-state.tsx` |
| Exportar | `components/export-dropdown.tsx` (+ `ExportExtra`) |
| Carregando | `components/ui/skeleton.tsx` |

Se falta um papel novo (ex.: `PageHeader`), crie **um** componente em `components/ui/` e registre no catálogo do doc.

## Regras que não se negociam

1. **Sem KPI duplicado**: a página já mostra Faturamento/Pedidos/Ticket/Margem; aba não repete.
2. **Gráficos orientados a uma pergunta analítica**; não duplicar a tabela nem adicionar gráfico decorativo.
3. **Máx. 8 colunas visíveis** por padrão; resto em *Colunas* (`hiddenColumnIds`).
4. **Chevron de detalhe à esquerda** (`detalhePrimeiraColuna`) em tabela larga; nunca na última coluna.
5. **Sem totalizador próprio** — rodapé é o do `ReportTable`.
6. **Filtro de visão fica na barra do relatório**, não no cabeçalho da tabela; ordenação/densidade não consultam a API.
7. **Exportação** sempre no dropdown, nunca botão solto; reflete a coleção filtrada completa.
8. **Cores só por token** (`--positivo`, `--negativo`, `--atencao`, `--border`…). Nunca hex no componente.
9. **Números**: classe `.num` (tabular), alinhados à direita; `kind` da coluna define alinhamento e export.
10. **Texto**: escala fixa (10,5 / 11,5 / 12,5 / 13,5 / 16 / 22). Evite `text-[13px]` novo.
11. **Card com `overflow-hidden`** mata `position: sticky` — use `overflow-visible` no pai do cabeçalho fixo.
12. **Um `<h1>` por página**; título de bloco em `h2`/`CardTitle`.

## Checagem antes do commit

```bash
npx tsc --noEmit
npm test
npm run build
```

Layout mudou? Anexe **antes/depois** e meça: altura até o primeiro dado, colunas visíveis, `scrollWidth ÷ innerWidth` da tabela (meta ≤ 1,0 em 1440 px).

## Armadilhas já pagas

- Preferência de coluna salva como *visíveis* escondia coluna nova → guardar `hiddenColumnIds` e só gravar depois de carregar a preferência da tabela (`chaveCarregada`).
- Header sticky sumia por causa de `overflow-hidden` do `Card`.
- Chevron de detalhe na última coluna exigia rolar a tabela para achar → `detalhePrimeiraColuna`.
- `ReportTable` esticado por 13+ colunas: revisar `kind` e mover colunas para *Colunas* antes de adicionar outra.

## Primitivas e qualidade analítica

Consulte as decisões vigentes em `docs/design-system.md` (3.3 e 7). Não duplicar cronogramas ou versões nesta skill. Leia `docs/analytics-quality.md` para os gates de adoção do Engineering Core. Preservar identidade local, não copiar componentes gerenciados e não marcar validações não executadas como aprovadas.

Deploy local é operação separada, apenas com autorização e ambiente adequado. Para padrões gerais, consultar [UX](../engineering-quality/references/ui.md), [página](../engineering-quality/templates/page.md), [formulário](../engineering-quality/templates/form.md) e [tabela](../engineering-quality/templates/data-table.md). O contrato de totais/exportação do Reports prevalece: coleção filtrada completa, sem inventar paginação remota.

## Web-first

Antes de mudar navegação, PWA ou troca de empresa, consulte a seção Web-first e troca de contexto de `docs/design-system.md`. Reutilize AppShell, Drawer, EmpresaNavSelect e componentes analíticos existentes. Não envie entidades do banco completas ao cliente, não confunda comparação pendente com zero e não adicione cache persistente de dados autenticados.

## Separação de relatórios

Adotar o contrato analítico do Engineering Core em todas as visões (Compras é referência histórica, não autoridade independente): consulta/contexto → indicadores → resultados (filtros, tabela, totais e paginação) → diagnósticos → GlossarioRelatorio independente e recolhido. Não agrupar interpretação e definições dentro do card da tabela. Reutilizar ReportTable, ReportDiagnostics e MetricsStrip; preservar fórmulas e definições. Verificar o padrão no documento oficial e homologar visualmente.

Identidade: logo Trilink centralizado e ampliado; Syspro ERP identifica a fonte no cabeçalho e login. Administração no dropdown da conta condicionado às permissões, sem perfil duplicado na topbar. Filtros e seletores em faixas independentes antes da tabela. Consolidar dependência, concentração e diagnósticos em uma única seção Outros indicadores por visão; glossário separado.

Preferências de aparência (claro, escuro, sistema) no menu da conta; login oferece as mesmas opções. Cadastros administrativos: listagem compacta com busca e ação de inclusão, menu por linha, formulário e vínculos em Drawer. Separar empresas e inventário de servidores em visões, sem KPIs decorativos. Manter alertas de impacto de credenciais e revogação de acessos.

## Aparência
Menu pessoal e login: somente modo claro/escuro/sistema. Base de superfícies e acento primário independentes, institucionais e únicos por instalação em Configurações → Aparência, com autorização administrativa no servidor e prévia isolada. Não persistir paleta por usuário ou empresa; não duplicar provider. Consultar docs/design-system.md para contrato e gates.
