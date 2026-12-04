# Dashboard analítico — template
## Definição
Ator, decisão, pergunta, indicador, unidade, fórmula e versão, origem, escopo, período/fuso, granularidade, cobertura, atualização, comparação e autorização. Identificar dados ausentes.
## Composição
Resumo acionável → tendência → decomposição → detalhes sob demanda. Filtros comuns, drill-down consistente, tabela equivalente, estado loading/empty/error/partial. Reutilizar tokens e primitivas. Sem duplicação de métricas ou gráficos decorativos.
## Contrato e teste
Fixtures sintéticas: vazio, zero, nulo, pontos irregulares, duplicação, lacuna, horário de verão, mudança de unidade, período parcial, denominador zero, escopo A/B, respostas atrasadas e cancelamento. Validar total exato independente de paginação ou downsampling. Testar exportação e filtros equivalentes.
## Benchmark
Comparar renderizadores em versões fixadas: 30/365/1000/10000/50000 pontos, 1 e múltiplos painéis, mobile/desktop. Medir montagem, interação, memória, bundle, requests e precisão; registrar hardware, navegador, SHA, repetição e percentis. Critérios aprovados antes do teste. Sem resultados fabricados.
## Aceite visual
Temas/paletas/contraste, foco e teclado, tooltip acessível, unidades e resumo textual/tabela, ausência de overflow, reduced motion, zoom e seleção quando aplicável. Não declarar conformidade apenas com testes automáticos.
