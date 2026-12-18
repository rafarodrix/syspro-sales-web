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
Classificação de estoque utiliza o mesmo motor de situações em resumo e distribuição; valorização exige saldo e custo conhecido. Aging deve reconciliar com saldo aberto até R$ 0,01, caso contrário domínio indisponível. Série de lucro/margem diária suprime cobertura incompleta; cobertura continua visível na tabela. Perfis aceitam apenas propriedades próprias do catálogo. Homologação de navegador, PDF e benchmark ainda exige execução.

## Rodada DASH / OPORT — composição executiva

Central de oportunidades independente no menu, logo após Dashboard. O Dashboard mantém resumo acionável de até três sinais; acompanhamento, busca, filtros e exportação da carteira vivem em /oportunidades. Ambas as páginas usam o mesmo contexto de consulta autorizado. Não duplicar geradores de alertas e não criar um segundo DataTable. Margem bruta ganha KPI próprio; produtos por documento migram para métricas de eficiência; nomenclatura dos documentos é coerente com a contagem por chave fiscal. Horário mostrado é conclusão da consulta (inclusive inicial e respostas reaproveitadas), não atualização efetiva do ERP. Comparações indisponíveis têm retry próprio. Consolidação parcial identifica a quantidade de empresas e exibe participação quando houver mais de uma. Nenhuma alteração de fórmula de custos.

Restam refinamentos do roadmap DASH: preservar snapshot confirmado durante refresh de mesmo escopo, preferências de visualização do próprio Dashboard, revisão de renderizadores e benchmark, paridade completa de exportações e drill-down, validação real por domínio e evidências de tema/mobile. Separar conclusão de implementação e homologação; utilizar o gate consolidado na mesma branch.
