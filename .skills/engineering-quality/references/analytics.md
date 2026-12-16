# Analytics, dashboards e visualização
## Seleção de tecnologia
Candidatos, não dependências obrigatórias: Recharts 3 para dashboards React/shadcn; Apache ECharts modular para exploração densa, zoom, brush e heatmaps; uPlot para séries alinhadas quando benchmark justificar; visx para visualização especializada. Preservar bibliotecas existentes se adequadas. Comparar licença, manutenção, compatibilidade React/SSR, bundle, acessibilidade, precisão e desempenho em dados sintéticos representativos. Não instalar dois motores por conveniência. TanStack Query candidato quando o cache local não atender; preservar isolamento por titular e cancelar/invalidate após commit. Core não carrega runtime de gráficos.
## Contratos e qualidade
Cada métrica declara ID, definição, unidade canônica, fórmula/versionamento, origem, escopo autorizado, intervalo e fuso, granularidade, cobertura, atualização, valor nulo e política de comparação. Distinguir zero observado de ausência, atraso, erro e recorte parcial. Intervalos [start,end), timestamps inequívocos, dias locais conforme fuso. Agregação e cálculos de domínio no backend; não somar página parcial nem calcular média de médias sem pesos. Dados brutos preservados; downsampling apenas para exibição, com estratégia declarada, lacunas, extremos e limites; tooltip e totais não inventam precisão. Exportar coleção autorizada com filtros equivalentes, não amostra visual. Evitar métricas compostas não validadas. Dados pessoais não entram em logs ou fixtures.
## Componentes
Reutilizar shell e tokens do produto. ChartFrame, MetricDisplay, ChartLegend, ChartTooltip, DateRangeFilter, SeriesSelector, CoverageState, ChartDataTable, ComparisonBadge e Empty/Error/Loading existentes ou equivalentes. Um título e uma pergunta por painel. Linhas para tendências, barras para categorias, histograma para distribuição, scatter para associação, heatmap para padrões, faixa para intervalos. Barras partem de zero salvo justificativa explícita; eixos/unidades visíveis, sem 3D, sem suavizar lacunas, sem cor como único sinal. Acessibilidade: teclado, resumo textual e tabela equivalente, foco, temas, contraste e reduced motion. Drill-down mantém filtros/escopo. Não adicionar provider paralelo.
## Simplificação e equivalência
Para poucas categorias, preferir lista ou barras HTML/CSS com valores explícitos quando engine não agregar valor. Resolver tokens efetivos do tema na fronteira da biblioteca, alinhar séries por chave temporal, e verificar contraste real. Indicador, detalhamento e exportação devem reconciliar sob o mesmo escopo, filtros, intervalo e definição; testar ausência, zero e paginação parcial.
## Desempenho
Consultar séries agregadas no PostgreSQL e usar índices/EXPLAIN conforme evidência; materializar somente após medir. Carregar módulos sob demanda, imports seletivos, ResizeObserver e descarte de instâncias. Medir 30/365/1000/10000/50000 pontos, múltiplos gráficos, mobile e desktop, mudança de filtros, zoom, memória, requests, bundle e precisão. LTTB para forma e min/max para extremos conforme finalidade; nunca usar amostra para totais. Registrar ambiente, versão, SHA e repetição. Metas iniciais de UX: LCP <=2.5s, INP <=200ms e CLS <=0.1 no p75 de campo; laboratório não substitui campo. Definir orçamentos locais antes de aceitar biblioteca.
## Referências verificadas em 2026-12-04
- https://ui.shadcn.com/docs/components/base/chart
- https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/
- https://echarts.apache.org/handbook/en/basics/import/
- https://github.com/leeoniya/uPlot
- https://www.chartjs.org/docs/latest/configuration/decimation.html
- https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
- https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/
- https://www.w3.org/WAI/tutorials/images/complex/
- https://web.dev/articles/vitals
- https://www.reddit.com/r/reactjs/comments/1xrpjot/i_built_the_same_two_charts_in_six_react_chart/ (benchmark comunitário, não generalizar)
- https://forum.intervals.icu/t/fitness-page-a-guide-to-getting-started/17702 (referência de produto, não regra de domínio)
- https://github.com/GoldenCheetah/GoldenCheetah (referência esportiva, não copiar código sem licença)

## Aplicabilidade por mercado

Analytics empresarial deve preservar reconciliação contábil/operacional, filtros, comparação equivalente, granularidade e drill-down. Analytics pessoal e esportivo prioriza trajetória individual, contexto temporal, origem, cobertura, unidades e privacidade; não inventar metas ou interpretações clínicas. Atendimento prioriza filas, tempos e cobertura dos eventos, com definições explícitas de SLA e estados. Em todos os casos, métricas e limites de alerta pertencem ao domínio do produto; o Core compartilha contratos, acessibilidade, testes e critérios de seleção de tecnologia. Comparar alternativas com tarefas e cardinalidades representativas, não apenas aparência de dashboards.

## Candidato processamento colunar
Comparar DuckDB Node Neo com SQL nativo antes de adotar Arrow ou Parquet. Usar fixtures sintéticas, escopo autorizado idêntico, precisão decimal e reconciliação integral; limitar memória, threads, arquivos temporários e concorrência. Proibir caminhos/SQL arbitrários de usuários. Medir latência fria/quente e custo de ingestão/exportação; meta candidata de redução >=30% na consulta selecionada. Não substituir banco transacional nem promover sem evidência.
