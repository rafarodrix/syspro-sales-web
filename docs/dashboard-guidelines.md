# Padrão de evolução do dashboard

Este documento registra as decisões de interface aplicadas ao dashboard para que novas abas mantenham o mesmo padrão sem duplicar regras.

## Ordem da experiência

1. Contexto: empresa, período consultado e última atualização.
2. Consulta: presets de período, datas manuais, comparação e exportação.
3. Resumo: KPIs principais e variações contra o período anterior.
4. Diagnóstico: indicadores de eficiência e leitura rápida.
5. Exploração: evolução temporal, rankings e detalhamento.

## Regras de interação

- Toda consulta deve aceitar o botão **Consultar** e a tecla `Enter` nos campos de data.
- Enquanto a API responde, os controles de consulta ficam desabilitados e o conteúdo principal usa skeletons.
- Resultado vazio deve explicar o que ocorreu e oferecer nova consulta, sem renderizar gráficos vazios como se fossem dados válidos.
- Filtros ativos devem permanecer visíveis junto ao contexto da consulta.
- Exportações devem respeitar exatamente o período e a empresa atualmente consultados.

## Regras visuais

- KPIs usam valor principal grande, unidade/subtítulo curto e comparação claramente separada.
- A cor não pode ser o único sinal de tendência; sempre usar texto ou ícone.
- Cards de análise devem usar a mesma escala de espaçamento, borda e raio dos componentes de `src/components/ui`.
- Em telas pequenas, o conteúdo deve empilhar sem esconder o contexto ou exigir zoom.
- Tabelas devem usar rolagem horizontal controlada e manter busca, ordenação e paginação acessíveis.

## Componentes de referência

- `src/components/date-range-filter.tsx`: presets, datas manuais e consulta por teclado.
- `src/components/kpi-card.tsx`: indicador com comparação, tendência e sparkline.
- `src/components/feedback-state.tsx`: erro e estado vazio padronizados.
- `src/components/data-filter-bar.tsx`: busca, filtros e limpeza em tabelas.
- `src/components/dashboard-view.tsx`: composição da visão executiva.

Antes de criar um novo componente, verificar se uma variante desses componentes resolve o caso. Isso evita cópia de markup e mantém a experiência consistente entre Dashboard, Vendas e Relatórios.

## Contrato central atualizado
Aplicar as referências analytics e analytics-dashboard do Engineering Core 7307e58 e o perfil analytics-reporting. Cada painel deve responder uma pergunta, declarar unidade, granularidade, cobertura e fonte, manter alternativa tabular acessível e preservar filtros aplicados no drill-down. Não usar interpolação suavizada para inventar extremos; comparação indisponível não equivale a zero. Manter Recharts e avaliar migração dos SVGs existentes somente com paridade e benchmark. Não duplicar motor analítico nem usar amostra de exibição em totais/exportação. Consultar docs/analytics-quality.md para gates pendentes.

## Visão 360° multidomínio
Rota /dashboard única, sem novo motor. Serviços autorizados já existentes para compras, entregas e títulos; estados independentes, abort ao trocar consulta, retry por domínio. Empresa individual obrigatória para domínios não consolidados. Estoque cobre produtos movimentados, não catálogo integral; valorização só com saldo e custo conhecidos. Títulos restritos ao código de empresa, nunca fallback bruto; janela consultada não equivale a carteira total. Exportação existente continua comercial. Abertura de compras/entregas recebe período aplicado para consulta manual. Validar autorização, latência, reconciliação, cobertura, escopo e comportamento em troca de empresa; não declarar homologação sem testes. Core 7307e58 permanece referência.

### Inteligência visual avançada
Recharts para evolução de rentabilidade, waterfall por departamento reconciliado, Pareto de receita positiva, matriz de produtos com custo completo e classificação/aging dos domínios. Sazonalidade mês × dia da semana usa média por ocorrência, não horário indisponível. Tabelas acessíveis preservam universo dos pontos elegíveis; dispersão mostra top 100 explicitamente. Exportação CSV dos domínios contém escopo, estado e valores apresentados; PDF comercial separado, exportação integral de séries e alertas unificados ainda pendentes. Homologação real, benchmark e reconciliação obrigatórios.

### Acabamento da Visão 360
Resumo e central de atenção precedem aprofundamento. Diagnósticos avançados carregados por import dinâmico e montagem condicional; preferência de expansão por ID de usuário no navegador, sem armazenar dados empresariais. Distribuições sob demanda; tabela de gráfico monta apenas quando aberta e pagina 50 registros. PDF executivo usa snapshot de domínios do recorte aplicado, desabilitado enquanto consultas estão pendentes, com indisponíveis explícitos e indicadores/distribuições/alertas; não é exportação integral de séries. Benchmark CPU: npx tsx scripts/benchmark-visao-360.ts; 30/365/1000/10000/50000 entradas, três rodadas medidas, reconciliação de receita e delta de heap observado (não pico nem benchmark de navegador). Executar Playwright em 320/390/1440 e matriz de temas, autenticação, comparação, PDF e reconciliação real. Resultados ainda não executados.

### Gate de fechamento
Classificação de estoque utiliza o mesmo motor de situações em resumo e distribuição; valorização exige saldo e custo conhecido. Aging deve reconciliar com saldo aberto até R$ 0,01, caso contrário domínio indisponível. Série de lucro/margem diária usa receita com custo de reposição válido; cobre bases completas ou parciais explicitamente, mantendo lacunas quando não há base. O percentual e estado da cobertura permanecem visíveis na tabela e exportação. Perfis aceitam apenas propriedades próprias do catálogo. Homologação de navegador, PDF e benchmark ainda exige execução.

## Rodada DASH / OPORT — composição executiva

Central de oportunidades independente no menu, logo após Dashboard. A carteira de oportunidades, seus sinais acionáveis, acompanhamento, busca, filtros e exportação vivem exclusivamente em `/oportunidades`. O Dashboard apresenta indicadores e tendências, sem repetir a carteira ou seus links de ação. A exportação executiva não duplica os sinais. Ambas as páginas usam o mesmo contexto de consulta autorizado. Não duplicar geradores de alertas e não criar um segundo DataTable. Margem bruta ganha KPI próprio; produtos por documento migram para métricas de eficiência; nomenclatura dos documentos é coerente com a contagem por chave fiscal. Horário mostrado é conclusão da consulta (inclusive inicial e respostas reaproveitadas), não atualização efetiva do ERP. Comparações indisponíveis têm retry próprio. Consolidação parcial identifica a quantidade de empresas e exibe participação quando houver mais de uma. Nenhuma alteração de fórmula de custos.

Restam refinamentos do roadmap DASH: preservar snapshot confirmado durante refresh de mesmo escopo, preferências de visualização do próprio Dashboard, revisão de renderizadores e benchmark, paridade completa de exportações e drill-down, validação real por domínio e evidências de tema/mobile. Separar conclusão de implementação e homologação; utilizar o gate consolidado na mesma branch.

## Refinamento de consulta, visualização e exportação
A atualização do mesmo recorte mantém os resultados anteriores explicitamente identificados até a primeira resposta válida; o botão de consulta força atualização comercial. Erro de refresh não converte o snapshot anterior em resultado novo. Consultas de domínios têm revisão independente e conservam a expansão das distribuições, com estado pendente explícito. Trocas de recorte não reaproveitam resultados anteriores como se fossem do novo período. O comparativo mantém o valor anterior durante refresh, com estado pendente, e não apresenta zero em caso de falha.
Preferências de visualização por usuário e navegador usam chave v2, com leitura compatível de expansão v1: métrica da evolução, métrica dos produtos, rankings e diagnóstico. O reset não altera empresa, período, dados ou preferências de DataTable. PDF executivo, CSV e XLSX compartilham a mesma coleção de linhas, contexto, disponibilidade e alertas; PDF comercial continua separado. São resumos, não exportações de todas as séries ou todos os registros analíticos. O arquivo tabular usa valores formatados dos indicadores; para cálculo e detalhe permanecem os relatórios.
Ainda sem validação executada nesta rodada. O log recebido da revisão anterior (2eeb291) mostrou typecheck com fixture de margens incompleta e duas falhas E2E de Compras sobre o contrato de busca e ações recolhidas no mobile. Corrigidos os cenários, pendentes de reexecução. Benchmark de motor compartilhado não equivale a benchmark de navegador.

A evolução diária usa dia relativo das janelas e identifica a data anterior correspondente na alternativa tabular. Ticket médio sem documento é indisponível (lacuna no gráfico), enquanto receita e documentos de dia consultado sem movimento podem ser zero. Não preencher lacunas com área ou linha interpolada. Mantido o renderizador atual, com contrato de pontos explícito; migração integral e benchmark de DOM permanecem pendentes.

Falha comercial inicial não impede consultas independentes de domínios ou leitura de carteiras registradas; o resumo identifica indisponibilidade comercial. Se uma nova seleção falhar depois de uma consulta confirmada, o contexto anterior continua explicitamente aplicado e as exportações ficam bloqueadas até uma resposta válida.

## FINAL — fechamento analítico após PR #34

Base `a2de730ac5f38955c18ff41028bc1908f731be81`. Hierarquia: faturamento, lucro/margem cobertos, documentos, ticket e clientes antes de métricas auxiliares. Sinais e evolução comercial antes dos domínios operacionais. Taxa de desconto, recorrência e impacto de frete usam a mesma definição na interface e no resumo executivo; denominadores indisponíveis não viram zero.

O menu de exportação preserva o resumo executivo e oferece PDF, CSV e XLSX de análises comerciais. A coleção detalhada usa o recorte confirmado, comparação explícita, contexto, unidade e disponibilidade; inclui todos os dias consultados, contribuições de departamentos, Pareto integral elegível, matriz integral elegível, rankings e distribuições. O XLSX detalhado conserva números, o CSV conserva decimal brasileiro e o PDF formata valores. Não representa documentos brutos nem exportação integral de cada domínio operacional. Para recortes muito grandes, preferir CSV/XLSX; capacidade e latência do PDF permanecem para homologação.

Drill-down de produtos, departamentos, vendedores e pagamento mantém empresa/período e filtra itens antes de agrupar notas. A chave de produto inclui empresa, código e unidade; parâmetros inválidos retornam nenhum item. Os documentos, totalizadores e arquivos do drill-down representam somente os itens correspondentes. Links exigem acesso a vendas. As tabelas de dados oferecem categorias completas com paginação e região rolável; o gráfico mantém limites visuais de legibilidade. Navegação de pontos diários usa setas, Home/End e um único foco Tab; tabelas continuam acessíveis por teclado. Preferências de visualização preexistentes preservadas.

Benchmark `benchmark:dashboard` integrado ao gate de alinhamento: 30, 365, 1k, 10k e 50k entradas sintéticas; mediana de três medições após aquecimento, preparo dos dados tabulares e reconciliação de receita. Heap delta observado não representa pico. Não mede DOM, serialização XLSX ou PDF. Testes unitários de recortes exatos e paridade da coleção e assertions de exportação no E2E e cenário sintético com 130 produtos em Chromium mobile e WebKit (teclado, paginação completa, CSV, reflow em 320/390px, screenshots claro/escuro e observação de tempos) preparados; nenhum gate completo executado nesta rodada. Renderização real, temas, mobile, download de arquivos grandes e conciliação autorizada com ERP seguem pendentes antes do merge.


## Consolidação UX/Core

- Preferências do Dashboard concentram visibilidade e configuração da página; os seletores de métrica pertencem aos próprios gráficos.
- Rankings são a referência para classificação completa; os cinco destaques do período reutilizam o primeiro colocado de vendedor, departamento e forma de pagamento como resumo contextual, sem nova consulta (decisão do PR #40).
- A Central calcula alertas comerciais quando ativa; as projeções dos domínios reutilizam o cache de consulta autorizado.
- Detalhes de leitura usam diálogo central; preservam recorte aplicado e retornam o foco ao acionador.


### Evolução temporal e composição (COREUX)

- A evolução diária usa posições reais por data, escala explícita e marcas compactas; atual e anterior usam traços distintos. Ausência de observação não é zero: interromper a linha e manter pontos isolados. O foco via setas/Home/End e o toque selecionam o dia, com valores exatos na faixa de inspeção, sem sobreposição de alvos invisíveis. Tabela acessível carrega linhas quando aberta.
- A análise avançada não repete a evolução de receita: oferece lucro e margem, com indicação de cobertura parcial de custo de reposição, lacunas quando não existe base válida e preferência da métrica. A receita continua disponível no detalhamento integral.
- Pagamentos representam faturamento classificado pela forma declarada na nota, não recebimento financeiro. Uma ou duas categorias positivas: barras; três ou mais: rosca, com agrupamento explicitado e detalhe integral. Saldos negativos ou denominador não positivo não constituem composição; mostrar dados, sem percentual artificial para denominador zero.
- Sparklines decorativos usam SVG leve; não executar cálculos da visão 360 na Central de Oportunidades. Preservar exportação integral e autoridade de métricas. Testes de escalas, composição, interação e desempenho browser devem integrar a validação final; não foram executados nesta etapa.
