# Design System — SysproERP Reports (Trilink)

## Governança vigente — Engineering Core

Engineering Core (engineering-quality e analytics-reporting) define a arquitetura visual transversal, acessibilidade, padrões de composição e evidências. Este documento preserva identidade Trilink Reports, tokens executáveis, componentes locais e contratos analíticos. As decisões históricas abaixo são inventário de evolução, não uma autoridade concorrente. Não copiar CSS de outros produtos, não substituir componentes por estética, não impor a mesma tela a fluxos distintos. Resolver divergências explicitamente e registrar aprendizado central. Consulte docs/analytics-quality.md e docs/ui-consolidation.md.

Documento oficial de UI/UX do **SysproERP Reports**. Referência de **arquitetura visual**: Engineering Core; Brivel ERP (antigo AutoCar) como referência histórica, não fonte de CSS. **Identidade visual: Syspro** — copiamos padrões e disciplina, não cores nem CSS.

> Regra de ouro: o Engineering Core governa os padrões transversais; este documento descreve a aplicação local. Divergências devem ser resolvidas explicitamente, não por duplicação de contratos.

---

## 1. Princípios

1. **Densidade > decoração.** A tela é ferramenta de trabalho: mais linhas visíveis, menos contorno, sombra e card.
2. **Um componente por papel.** Existe *uma* forma de mostrar métrica, *uma* de mostrar tabela, *uma* de filtrar. Variação é prop, não cópia.
3. **Número alinhado é número legível.** Toda coluna numérica usa `tabular-nums` (classe `.num`), alinhada à direita.
4. **Contexto sempre visível.** Empresa + período consultado aparecem juntos e permanecem ao rolar.
5. **Detalhe não empurra conteúdo.** Consultas de detalhes extensos usam `DetailDialog` centralizado no desktop e folha inferior adaptativa no celular. Expansão inline fica reservada a detalhes simples explicitamente configurados. Ações de abertura devem ter nome acessível e restaurar o foco.
6. **Sem KPI duplicado.** Se a página já mostra Faturamento/Pedidos/Ticket/Margem, a aba não repete.
7. **Gráfico só responde pergunta de negócio.** Relatório é tabular; gráfico vive em dashboard.
8. **Cor nunca é o único sinal.** Tendência tem seta/sinal além da cor (acessibilidade).

---

## 2. Tokens

Valores ficam em `src/app/globals.css`. Componentes usam **token semântico**, nunca hex.

### 2.1 Cores (papel → token → valor)

| Papel | Token | Claro | Escuro |
| --- | --- | --- | --- |
| Fundo da aplicação | `--background` | `oklch(0.99 0 0)` | `oklch(0.135 0.008 260)` |
| Superfície (card/tabela) | `--card` | `oklch(1 0 0)` | `oklch(0.200 0.010 260)` |
| Cabeçalho rebaixado da tabela | `--superficie-baixa` (`bg-superficie-baixa`) | `oklch(0.964 0.003 250)` | `oklch(0.125 0.008 260)` |
| Superfície secundária | `--muted` | `oklch(0.965 0 0)` | `oklch(0.235 0.010 260)` |
| Borda | `--border` | `oklch(0.91 0 0)` | `oklch(1 0 0 / 18%)` |
| Borda forte | `--borda-forte` | mistura de `--border` + `--foreground` | idem |
| Texto | `--foreground` | `oklch(0.145 0 0)` | `oklch(0.95 0.005 260)` |
| Texto secundário | `--muted-foreground` | `oklch(0.5 0 0)` | `oklch(0.800 0.004 260)` |
| Primária (ação) | `--primary` | `oklch(0.488 0.243 264.376)` | `oklch(0.62 0.16 264)` |
| Sucesso / favorável | `--positivo` | `oklch(0.48 0.12 155)` | `oklch(0.76 0.15 155)` |
| Atenção | `--atencao` | `oklch(0.49 0.11 70)` | `oklch(0.8 0.14 80)` |
| Erro / negativo | `--negativo` | `oklch(0.56 0.19 25)` | `oklch(0.72 0.17 25)` |
| Divisor hairline | `--linha` | `oklch(0.91 0 0)` | `oklch(1 0 0 / 14%)` |

### 2.2 Tipografia

- Fonte: `--font-sans` (system-ui). Mono para códigos: `--font-mono`.
- Escala (px): `10.5` rótulo de KPI · `11.5` apoio · `12.5` corpo de tabela · `13.5` corpo · `16` título de bloco · `22` valor de KPI.
- Peso: 400 dado · 500 nome · 600 rótulo · 700 valor/título.
- Nunca `text-[13px]` solto: use a escala (`text-xs`, `text-[11px]` só via componente).

### 2.3 Espaçamento, raio e sombra

- Grade de 4 px: 4 · 8 · 12 · 16 · 24 · 32.
- Raio: `--raio-sm` 8 · `--raio-md` 10 · `--raio-lg` 14.
- Sombra: no máximo `shadow-2xs` em superfície elevada (menu, popover). Tabela e card não usam sombra.

---

## 3. Componentes oficiais

| Papel | Componente | Status |
| --- | --- | --- |
| Cabeçalho de página | `components/ui/page-header.tsx` | ✅ oficial (piloto Vendas) |
| Consulta + filtros | `components/ui/search-toolbar.tsx` + `DateRangeFilter` | ✅ oficial; substitui `AnalysisQueryCard` |
| Filtros secundários | `components/ui/filtros-popover.tsx` | ✅ oficial (popover com contador) |
| Chips de filtro ativo | `components/ui/filtros-ativos.tsx` | ✅ oficial (remoção individual) |
| Filtro de campo único | `relatorios/filtro-relatorio.tsx` | Padrão aprovado (28 usos) |
| Busca em tabela | `DataFilterBar` | Padrão aprovado (7 usos) |
| Tabela analítica | `relatorios/report-table.tsx` | **Padrão oficial** (38 usos inventariados em 17/12/2026) |
| Tabela simples (config/usuários) | `ui/table.tsx` | Restrito a CRUD, nunca a relatório |
| Métrica de topo | `analytics/metrics-strip.tsx` | Padrão oficial |
| KPI executivo | `kpi-card.tsx` | Dashboard |
| Faixa de resumo de relatório | `relatorios/report-indicators.tsx` + `analytics/metrics-strip.tsx` | Padrão oficial |
| Alternância de visão | `relatorios/report-view-toggle.tsx` | Padrão oficial |
| Detalhe de registro | `renderDetalhe` do `ReportTable` (chevron à esquerda) | `detalheEm="dialog"` para consultas extensas; inline para detalhes simples |
| Estado vazio/erro | `feedback-state.tsx` | Padrão oficial |
| Carregamento | `ui/skeleton.tsx` | Usar por bloco, nunca spinner de página |
| Exportação | `export-dropdown.tsx` (+ `ExportExtra`) | Padrão oficial — nada de botão solto |

### 3.1 Regras de tabela (`ReportTable`)

1. Primeira coluna = identificação e **sticky**; com detalhe, o chevron vem **antes** dela (`detalhePrimeiraColuna`).
2. Toda coluna declara `kind` (`name`, `number`, `currency`, `percent`, `date`, `month`) — isso define alinhamento e formato de export.
3. Exportar sempre reflete **a coleção filtrada completa**, não a página.
   Cada `ReportTable` declara `preferenceId` estável; `caption` e `label` são apenas apresentação. Para uma chave histórica usar `legacyPreferenceId` explícito e congelado; não derivar de título, tradução ou nome do arquivo. Preferências v3/v4 são vinculadas à conta autenticada e mantêm seus recortes anteriores.
4. Máximo prático: **8 colunas visíveis** por padrão; o resto atrás de *Colunas* (persistido em `hiddenColumnIds`).
5. Cabeçalho fixo ao rolar (o `Card` pai **não** pode ter `overflow-hidden`).
6. Nenhum totalizador próprio: o rodapé é o padrão do componente.

### 3.2 Regras de filtro

1. Período + empresa no topo, persistidos; trocar de aba não perde o recorte.
2. Filtros da visão ficam na barra do relatório, nunca dentro do cabeçalho da tabela.
3. Filtro aplicado aparece como **chip removível** (UX06).
4. Ordenação, densidade e visibilidade de coluna são locais: **não** consultam a API.

---

## 3.3 Decisões de bibliotecas (Syspro Reports)

Antes de instalar qualquer coisa: **o que já existe no `package.json` resolve?** Instalado hoje: Next 16.5.3, React 19.3.1, Tailwind 4, `@base-ui/react` 1.9.0 (Radix não consta como dependência direta no manifesto atual; verificar imports e lock transitivo), `lucide-react`, `recharts` 3, TanStack Query 5, TanStack Table 9, `clsx` + `tailwind-merge`, `sonner`, `zod`.

| Biblioteca | Decisão | Motivo |
| --- | --- | --- |
| Tailwind CSS 4 | **usar** (já instalado) | Fundação visual e tokens. |
| Base UI | **adotado** | Primitives de composição, menus, diálogos, seletores e popover. |
| Radix UI | **em retirada** | Remover após auditoria dos consumidores e regeneração do lockfile. |
| React Aria Components | **não instalar** | Não duplicar primitives sem necessidade demonstrada. |
| shadcn/ui | **usar como padrão** (já instalado) | Base dos componentes em `components/ui`. |
| TanStack Table | **adotado** | Motor do ReportTable; consolidar estados, preferências e exportação. |
| TanStack Query | **adotado** | Cache autenticado e consultas; simplificar wrappers existentes. |
| TanStack Virtual | **avaliar depois** | Hoje paginamos (25/50/100). Só faz sentido quando alguma tela precisar renderizar > 1.000 linhas de uma vez. |
| Recharts 3 | **usar** (já instalado) | Gráficos de dashboard. |
| Apache ECharts | **não instalar** | Dois motores gráficos no bundle sem necessidade comprovada. |
| Motion | **removido** | Animações CSS e reduced motion; não reinstalar sem justificativa. |
| Lucide | **usar** (já instalado) | Ícones. |
| Kibo UI / Magic UI | **referência visual** | Padrões para consultar, não dependências. |

Regra: nova dependência de UI exige justificativa escrita aqui e ganho que o componente existente não entrega.

### 3.3.1 Primitives — Base UI

O PR #31 adota `@base-ui/react` 1.9.0 e `base-nova` no components.json. Badge, Button, Dialog, Drawer, Dropdown Menu, Select e TableControls foram migrados. Label e demais elementos nativos permanecem. Os wrappers preservam os contratos locais de composição, sem exigir alterações indiscriminadas nos consumidores.

Radix não consta como dependência direta no manifesto atual. O registro histórico de retirada não autoriza reintrodução. Antes da remoção, executar `npm run ui:check`, eliminar referências detectadas e regenerar o lockfile pelo npm. Não remover dependências transitivas utilizadas por outros pacotes.

Homologação pendente: foco, teclado, Escape, links compostos, valores e rótulos dos selects, menu de conta, exportações, preferências da tabela, mobile, temas, reduced motion, typecheck, testes e build. A auditoria de imports não substitui esses testes.

### 3.4 Pass enterprise (aparência sóbria)

O que faz uma tela parecer "gerada por IA" não é a biblioteca: é excesso de cor decorativa, escala tipográfica inventada, sombra/raio variados e texto verboso. Regras aplicadas:

1. **Ícones neutros**: navegação inativa usa `text-muted-foreground`; a ativa pode usar o token de domínio. Estados semânticos são independentes.
2. **Sem emoji na interface** (nem 🟢/🛑/💡/🏢) — status é badge/pílula com texto.
3. **Card**: `rounded-lg`, borda `border-border/70`, **sem `ring` e sem `overflow-hidden`** (o ring duplicava com borda e o overflow matava sticky).
4. **Escala tipográfica com piso de 11 px** para rótulos e 12 px para dado; nunca `text-[9px]`.
5. **Data sempre pt-BR** (`formatarDataBr`) — ISO só em payload/export.
6. **Contagem pluralizada** (`1 nota` / `12 notas`).
7. **Uma cor de ação** (primária), tokens de domínio e semânticas. Proibidas paletas avulsas por relatório.

Antes → depois medido:

| Indicador | Antes | Depois |
| --- | --- | --- |
| Cores de ícone na navegação | 9 tons diferentes | 1 (neutro) |
| Tamanhos de fonte distintos | 9 / 9,5 / 10 / 10,5 / 11 / 11,5 | 10 / 11 / 12 / 13 / 16 / 22 |
| Chrome do card | `rounded-xl` + `ring-1` + `overflow-hidden` | `rounded-lg` + `border` |
| Emojis na UI | 3 (+ artefatos em código gerado) | 0 |

### 3.5 Rodapé de tabela, filtro de período e consulta compartilhada

**Rodapé único.** A contagem e a navegação usam `TablePagination`; agregados monetários e quantitativos de domínio usam `ReportTable › resumo`, calculados sobre todo o recorte filtrado. Não criar `TableFooter` por tela. Em visão principal com espaço livre, `preencherAltura` ancora apenas a paginação ao fim da área de resultados no desktop; os valores agregados permanecem junto às linhas. No mobile, tabelas aninhadas ou várias tabelas, manter fluxo natural. Uma página omite anterior/próxima. Exceção local de densidade: quando nenhum tamanho permitido sequer altera o recorte (ex.: 3 classes ABC, mínimo 5), mostrar apenas a contagem acessível, sem alterar ou apagar o tamanho salvo. O seletor reaparece se algum tamanho voltar a produzir recorte distinto.

```tsx
<ReportTable
  resumo={(linhas) => ({
    label: `${linhas.length} fornecedores`,
    itens: [{ rotulo: "Lucro", valor: formatarMoeda(...) }],
  })}
/>
```

**Filtro de período em duas linhas.** Linha 1: atalhos + De/Até + Consultar. Linha 2: `Comparar com [modo] · janela anterior · atualizado às HH:MM`. O comparativo nunca aparece em outro bloco da tela.

**Sem repetição de contexto.** O topo não repete empresa nem quantidade de itens (essas informações estão no seletor de empresa e no rodapé). Título de página vem do `PageHeader`; o `AnalysisQueryCard` foi removido.

**Consulta compartilhada.** O QueryClient vive no layout raiz, limitado à sessão e revisão de autorização. Dashboard, Oportunidades, Vendas e Relatórios resolvem o recorte no servidor e consomem a mesma chave de `reportQueryKeys` no cliente (TTL 5 min, dedupe por chave), sem serializar vendas no HTML/RSC. Navegação no mesmo recorte válido reaproveita o cache; a comparação tem identidade própria. Consultar o mesmo recorte força a atualização; mudar o recorte reutiliza uma entrada válida se existir. Margens usa apenas sua consulta específica. A atualização explícita invalida a chave solicitada.

---


**Fechamento do relatório.** Indicadores extras e leitura ficam no fim, nunca entre os cards e as tabelas:

```
─────────  LEITURA DO PERÍODO  ─────────
▸ Outros indicadores · mudança de mix     (acordeão: métricas + contribuição)
▸ Como interpretar e definições           (acordeão: glossário do relatório)
```

`ReportDiagnostics` sempre com o prefixo "Outros indicadores · <tema>". Painéis contextuais de uma tabela (ex.: Dependência do portfólio) ficam logo após a própria tabela, em bloco separado.

---


Estrutura fixa do relatório, de cima para baixo:

```
PageHeader
filtros (atalho + dias + datas + comparativo + Consultar)   → 1 linha
──── RESULTADOS ────            (separador antes das tabelas)
KPIs · tabelas · rodapé padrão
──── LEITURA DO PERÍODO ────    (separador antes do fechamento)
▸ Outros indicadores            (título único; o tema vai dentro do painel)
▸ Como interpretar e definições
```

Ajustes finos de filtro: atalhos viram select no modo compacto (placeholder "Personalizado" quando o recorte não casa com nenhum atalho), a duração em dias aparece ao lado das datas, e a janela comparada só é exibida a partir de `2xl` (fica no `title` do elemento).

---


**Sazonalidade em uma visão só.** A aba deixou de ter três visões e passou a ter um agrupamento único: `Agrupar por` (Dia · Dia da semana · Quinzena · Mês) + `Dias da semana` (múltipla escolha, padrão todos) + `Por mês` quando o agrupamento é dia da semana. `analiseSazonalidade()` devolve também `porMesDiaSemana` (mês × dia da semana) para viabilizar esse recorte.

---

## 4. Auditoria atual (UX01)

Inventário histórico, não representa o catálogo vigente. Medido em 2026-11-26 sobre `src/` (215 arquivos TS/TSX, 82 componentes):

| Sintoma | Número |
| --- | --- |
| Tamanhos de fonte arbitrários (`text-[Npx]`) | **172** ocorrências em 36 arquivos |
| `rounded-*` / `shadow-*` / `border` / `bg-muted/*` dispersos | 149 / 65 / 80 / 92 |
| Componentes de métrica diferentes | **8** (`kpi-card`, `action-metric-card`, `metrics-strip`, `report-metric-strip`, `ranking-card`, `pie-chart-card`, `estoque-metricas`, `ui/card`) |
| Formas de filtrar | **3** (`date-range-filter`, `filtro-relatorio`, `data-filter-bar`) |
| `<table>` fora do `ReportTable` | **7** arquivos |
| `<h1>` (cabeçalho não padronizado) | 5 arquivos |
| Relatório com mais de 20 colunas | Análise de Compras (22) |
| Relatório com 13 colunas | Fornecedores/Carteira |

**Conclusão:** a base funcional está boa; o custo está em **repetição de primitivas** e **densidade vertical** (250–300 px antes do primeiro dado).

---

## 5. Roadmap UX (entrega/Syspro Reports)

| Código | Entrega | Prioridade | Status |
| --- | --- | --- | --- |
| UX01 | Auditoria da interface | P0 | ✅ concluída (seção 4) |
| UX02 | Design tokens e temas | P0 | ✅ tokens semânticos em `globals.css` (seção 2) |
| UX03 | Layout principal e sidebar recolhível | P0 | parcial — `PageHeader` + `SearchToolbar` em Vendas; replicar nas demais |
| UX04 | Componentes compartilhados (`PageHeader`, `SearchToolbar`, `FiltrosPopover`) | P0 | ✅ base criada |
| UX05 | Motor visual de tabelas | P0 | ✅ `ReportTable` (15 telas) — colunas essenciais ainda opcionais |
| UX06 | Motor de filtros (`SearchToolbar` + popover + chips) | P0 | ✅ base completa em Vendas |
| UX07 | **Relatório piloto: Vendas** | P0 | em andamento — cabeçalho, consulta, filtros e chips prontos; histórico: drawer de NF substituído por diálogo central; revisar `NumericCell` |
| UX08 | Indicadores e dashboards | P1 | ⏳ |
| UX09 | Gráficos e drill-down (diálogo contextual) | P1 | ⏳ |
| UX10 | Loading, erro e vazio padronizados | P1 | parcial (`FeedbackState`) |
| UX11 | Responsividade e acessibilidade | P1 | ⏳ |
| UX12 | Performance de interface (cache, skeleton por bloco) | P1 | parcial (`useConsulta`) |
| UX13 | Remoção de legado (8 metric cards → 2) | P1 | ⏳ |
| UX14 | Documentação + skill do projeto | P0 | ✅ este arquivo + `.skills/syspro-reports-design-system` |

### 5.1 Piloto UX07 — escopo fechado

1. `PageHeader` compacto: título + empresa + período + `Consultar` em **uma linha**.
2. Filtros em `SearchToolbar`: busca + chips, sem card de consulta gigante.
3. Tabela com **8 colunas essenciais**; resto em *Colunas*.
4. Detalhe da NF em `DetailDialog` (não expandir linha).
5. Estados: skeleton por bloco, vazio com próxima ação, erro com retry.
6. Critério de aceite: cabeçalho ≤ 120 px, tabela sem rolagem horizontal em 1440 px, exportações idênticas em conteúdo.

---

## 6. Governança

- Toda tela nova usa os componentes da seção 3. Componente que já existe **não** é recriado.
- Alterou padrão local? Atualize este documento canônico; ajuste a skill apenas se mudar seu gatilho, roteiro ou exceção específica.
- `npm run engineering:validate:full` e `npm run test:e2e` antes de considerar pronto; deploy é uma decisão separada.
- Comparação antes/depois obrigatória em mudança de layout (print + medida de altura/largura).

## 7. Contrato de qualidade analítica

O AppShell compartilha os menus entre desktop e mobile; não duplicar listas nem regras de visibilidade. O dashboard usa PageHeader e SearchToolbar; manter empresa e período aplicado visíveis. KpiCard é exclusivo de indicadores principais do dashboard; MetricsStrip é a faixa de contexto e pode conter ações de decisão. Não duplicar métricas entre esses papéis.

Séries temporais correspondem ao indicador e à granularidade. Omitir série sem dados apropriados; não substituir por outra métrica. Resultados negativos usam eixo com sinal, barras proporcionais e zero real; não inventar extremos por interpolação. Comparações de lucro exigem custos nos dois períodos. Usar tokens também em SVG. Ações usam botões nativos, foco visível e nomes acessíveis.

O CSS global é a referência executável dos valores de tokens; não copiar valores para outros documentos. Consulte [evidências e roteiro de adoção](analytics-quality.md) para auditoria, testes e distribuição do Engineering Core. A implementação em branch não equivale a homologação.

## Web-first e troca de contexto

- AppShell: sidebar desktop, navegação inferior mobile, Menu Mais via Drawer e catálogo central de navegação. Links analíticos não antecipam consultas pesadas.
- DetailDialog: detalhes somente de consulta, central no desktop e adaptativo na base no celular; corpo rolável, título e fechamento fixos, Escape e retorno do foco.
- Drawer: painel lateral para edição, navegação e filtros no desktop e gaveta inferior no celular; reutilizar Base UI Dialog, preservar foco e áreas seguras. Controles primários por toque de 44px.
- Dashboard: faturamento prioritário, valores e unidades separados, filtros explícitos em gaveta mobile; não duplicar métricas ou bordas decorativas.
- Tokens de domínio em globals.css são distintos de sucesso/erro/alerta. Sua aplicação e contraste real ainda precisam de homologação.
- EmpresaNavSelect: busca, seleção simples/múltipla, feedback de transição, persistência do contexto confirmado. O cliente recebe apenas id, cnpj e razaoSocial; credenciais ficam no servidor.
- Dashboard: autorização/contexto antes de consulta pesada; Suspense identificado pelo recorte; comparação após indicadores atuais, cancelamento e descarte de respostas antigas. Exportação indisponível durante erro/carregamento/comparação pendente.
- PWA: manifesto e guia contextual, aviso de conectividade. Não registrar service worker que armazene HTML autenticado, dados empresariais ou sessão. Ícones raster e testes de instalação real pendentes.
- Evidência exigida: typecheck, lint, testes, build, e2e com 320/390/412/768/1366/1920px e temas, troca de empresa sob atraso, foco, isolamento e instalação real. Nenhuma validação pode ser presumida pelo commit.

## Administração enterprise

- Listagem primeiro; criação em Drawer adaptativo, confirmação destrutiva em Dialog. Usar PageHeader, MetricsStrip e MetricValue oficiais; nenhum KPI decorativo ou saúde inferida da situação cadastral.
- Uma identidade de servidor: funções de `src/lib/servidor-syspro.ts`. Agrupamento visual não implica equivalência de credenciais, disponibilidade nem migração física de dados.
- Credenciais existentes são write-only para o cliente: DTO informa presença, alteração explícita e testes por ID autorizado. Nunca retornar segredo persistido em RSC ou resposta JSON.
- Não criar clones de componentes, aliases legados ou fallback silencioso. Migrar consumidores comprovados antes de remover implementações antigas. Evidenciar ausência de referências, typecheck, testes e build; não declarar ausência global de legado sem auditoria.
- Homologar formulários, estados vazios, erros, foco, toque, teclado e rolagem nas resoluções do perfil web-first. Evidências de código não equivalem a execução real.

## Organização dos relatórios analíticos

- Adotar a Análise de Compras como referência de separação: consulta e contexto, indicadores, resultados, diagnósticos complementares e glossário independente.
- Resultados contêm busca, filtros locais, ações, tabela, totais do recorte e paginação. Não envolver glossário e diagnósticos no mesmo card da tabela.
- Reutilizar ReportTable para título, totais e paginação; ReportDiagnostics reutiliza MetricsStrip. Não duplicar totalizadores nem indicadores com o mesmo significado.
- GlossarioRelatorio é independente, recolhido inicialmente e acessível por teclado; preservar definições e não ocultar alertas operacionais no glossário.
- Homologar antes/depois em desktop e mobile, inclusive ausência de rolagem horizontal da página, foco e exportação do recorte completo.

## Identidade e navegação de conta

- Marca Trilink centralizada e ampliada; Syspro ERP identifica a origem de dados no cabeçalho e login, sem rótulo Reports isolado.
- Administração (usuários e configurações) somente no dropdown da conta conforme permissões; não repetir perfil na barra superior. O menu móvel preserva as mesmas ações. Autorização real permanece no servidor.
- Relatórios: controles de consulta, filtros locais e ações de visão precedem a superfície tabular. Outros indicadores reúne diagnósticos em uma única seção por visão, inclusive dependência Top 10/20; não criar painéis soltos. Glossário permanece independente.

### Cadastros administrativos

Usar listagem compacta e componentes canônicos. Não repetir descrição, contagem e KPIs por perfil. Ações de editar, acesso, diagnóstico e exclusão em menu por linha; edição e vínculos em Drawer. Empresas e servidores são visões distintas do cadastro. Preservar avisos essenciais, confirmações destrutivas e autorização no servidor. Aparência claro/escuro/sistema no menu da conta; no login manter seletor independente.

## Aparência institucional e pessoal — AP01–AP10
Modo light/dark/system é pessoal, persistido em User.appearanceMode; visitante possui cookie separado. O menu da conta e login exibem apenas os três modos. A paleta institucional (blue, indigo, emerald, graphite) é global por instalação, em SystemSettings (ID global). Configurações → Aparência é restrita a configuracoes:gerenciar também na Server Action. Prévia isolada claro/escuro, confirmação explícita e restauração via rascunho. Não há paleta por empresa/usuário nem CSS arbitrário. Root layout lê paleta inclusive no login; mudança é visível em novas renderizações/recargas, sem promessa de atualização instantânea em outras abas. Tokens semânticos e de domínio independentes. next-themes único resolvedor. A migração remove coluna individual da branch anterior e inicia marca em azul, sem inferir padrão institucional de preferência pessoal. Validar migration em cópia descartável, testes de autorização reais, matriz de contraste, sistema, reload, troca de conta e flash; testes adicionados não executados nesta rodada.

## Base institucional independente
Configurações → Aparência possui base Original, Slate, Zinc, Stone (famílias inspiradas em Tailwind, valores locais), acento primário e prévia nos dois modos. SystemSettings.appearanceBase persiste a base por instalação; original preserva as superfícies da versão anterior. Salvar base e acento atomicamente, com permissão administrativa, sem alterar modo pessoal. Root aplica data-base e data-palette antes da hidratação. Catálogo conforme Engineering Core theme-catalog.md; homologar todas as 32 combinações efetivas (4 bases × 4 acentos × 2 modos), inclusive sistema, mobile e componentes. Não declarar contraste aprovado sem execução.

## Contratos locais de implementação e evidência visual

- Catálogo da seção 3 é proprietário dos componentes; quando a função não existir, criar uma única implementação compartilhada e registrar o papel. Período usa DateRangeFilter; ExportDropdown admite ExportExtra. Preservar os contratos atuais dos wrappers.
- Uma página tem um h1; blocos usam h2/CardTitle. Números usam .num e kind, tokens semânticos em vez de hex. As regras de tabela e tipografia das seções 2 e 3 prevalecem sobre exemplos históricos.
- Preferências de coluna: preservar hiddenColumnIds para não ocultar automaticamente uma coluna nova; somente gravar após carregar a preferência correspondente (chaveCarregada ou controle equivalente atual). Preservar ao menos uma coluna elegível, limites de largura, isolamento e erros explícitos de leitura; não restaurar dados inválidos como sucesso.
- Detalhe acessível à esquerda em tabelas largas; revisar kind e seleção padrão de colunas antes de aumentar a densidade. Preservar sticky sem overflow-hidden em ancestrais incompatíveis. Não criar rodapé ou totalizador concorrente. Usar exportação compartilhada, com conteúdo integral; a apresentação da ação deve respeitar o fluxo e espaço disponível, sem duplicar controles.
- Composição analítica: consulta/contexto, indicadores, resultados (filtros, tabela, totais e paginação), diagnósticos e GlossarioRelatorio independente e recolhido. Compras é referência histórica, não autoridade concorrente. Não agrupar interpretação dentro do card da tabela. Preservar fórmulas, escopo, cobertura e definição; não apresentar comparação pendente como zero.
- Em mudança visual, registrar antes/depois, altura até primeiro dado, colunas visíveis e relação scrollWidth/innerWidth (meta histórica de tabela <=1 em 1440px, exceção justificada por conteúdo); nunca impedir rolagem interna necessária nem zoom. Validar teclado, temas, desktop e touch, inclusive viewport amplo quando pertinente. Executar check/build e fluxo Playwright afetado conforme qualidade analítica; não declarar teste não executado como aprovado.

### Ações complementares e atalhos

O AppShell possui slots de ajuda e análise complementar no rodapé, nesta ordem visual e de teclado. `GlossarioRelatorio` e `ReportDiagnostics` reutilizam estes slots; sem destino, retornam ao fluxo normal. A análise usa os dados autorizados da visão atual, sem novo fetch. O cabeçalho dos relatórios não exibe estrela de favorito. Preferências da tabela e atalhos de navegação são contratos distintos; não apagar os favoritos existentes nem remover o comando no menu de navegação por causa desta mudança.


### Visões de relatório

No Syspro Reports, persistir escolhas explícitas da dimensão e do detalhamento por IDs estáveis e validados, em escopo de usuário e rotina. Drill-down temporário ou entrada com filtros explícitos não altera o padrão salvo. Preferências de colunas/visões e favoritos são independentes. A paginação da tabela principal pode usar `preencherAltura` em uma coluna flexível desktop, sem espaçar as linhas ou separar o totalizador dos dados. Tabelas secundárias conservam seu fluxo. Preferências de dimensão usam o armazenamento local existente; sincronização entre dispositivos ainda não é prometida.

### Indicadores contextuais dos relatórios

Usar `ReportIndicators` para preencher a faixa única superior da visão ativa; reutiliza `MetricsStrip` com layout compacto e adaptativo. Priorizar 3–4 indicadores principais (até quatro), com definição e escopo; não duplicar um panorama global sob as ações. Valores textuais longos podem quebrar linha, valores monetários preservam alinhamento. Indicadores auxiliares ficam na análise complementar. Exportações e totalizadores mantêm seu contrato próprio.

### Modos de análise e identidade da saída

Use `ReportDetailSelector` quando a dimensão possuir as três visões mutuamente exclusivas (Analítico, Sintético e Comparativo). A comparação é transitória: não deve substituir a preferência de detalhamento salva. Em dimensões exclusivamente agregadas, use a ação de comparação somente quando houver uma base anterior disponível. Não exiba filtros sem aplicação à visão ativa. Uma tabela standalone pode fornecer `exportacao.contexto` ao `ReportTable`, preservando sua identidade de preferências e garantindo o escopo real das saídas PDF, XLSX e CSV. Exportações de universo ou granularidade diferente devem ser identificadas como ações adicionais.

### Persistência de apresentação
Dimensão/detalhamento e agrupamento das visões comerciais, além das preferências executivas do Dashboard, usam a conta autenticada e chaves de apresentação allowlisted no armazenamento existente de preferências. O valor canônico no servidor tem precedência; a primeira migração apenas cria o destino quando ausente e mantém a origem local. Gravação condicional evita sobrescrever alterações feitas em outro dispositivo; conflito exige reabrir a tela. Filtros de negócio, períodos, resultados e IDs de empresas não fazem parte desse contrato.
