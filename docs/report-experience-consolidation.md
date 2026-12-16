# Consolidação da experiência dos relatórios

## Escopo
Nove relatórios comerciais, Separação e Entregas. Reutilizar ReportTable, ReportBarraVisao, SearchToolbar, DataFilterBar, MetricsStrip, Drawer e ExportarVisao. Não introduzir infraestrutura paralela. Engineering Core incorporado da main na revisão 09d0402 (merge e46b4c6).

## Visões e contexto
Sintético agrega por entidade; Analítico apresenta registros de origem. Itens começa no Sintético; Pedidos no Analítico. Drill-down mantém o período consultado e escopo autorizado. Preferências de colunas, ordenação, densidade e paginação pertencem à visão; exportação padrão usa o recorte integral ordenado e as colunas visíveis, não a página. Exportações extras de detalhes podem ter esquema próprio explicitamente identificado. Ausência de custo não equivale a margem zero. Ajuda e diagnóstico permanecem recolhíveis.

## Pedidos
API POST /api/pedidos?visao=separacao|entregas. Autorização por permissão específica e empresa ativa autorizada; somente uma empresa por consulta. A rota antiga resolve o destino autorizado. A projeção de separação omite responsável e horários de entrega. Identidade por empresa e ID_PEDIDO; sem ID não presumir duplicidade. Vínculos divergentes de entrega deixam responsável e saída indeterminados, sem multiplicar o pedido.

Campos confirmados: PEDIDO.NUMERO, PARTICIPANTE_NOME, DT_VENDA, HR_VENDA, HR_SEPARADO, HR_FECHAMENTO, ID_SEPARADOR, STATUS, STATUS2, TP_PEDIDO, ORIGEM, ENTREGA, VLR_TOTAL; ENTREGA.HR_SAIDA e ID_ENTREGADOR; EMPRESA.CD_EMPRESA. Nomes via USUARIO e PARTICIPANTE.

HR_SEPARADO encerra separação/conferência. STATUS2 EM SEPARACAO permite identificar andamento sem inferir hora de início. Venda até separado inclui espera. Saída até fechamento não mede duração da viagem nem jornada. Tempos são diferenças de horários do mesmo dia; sem datas específicas das etapas não inferir virada de dia. Limites operacionais de 15/30/50 minutos são provisórios. Pedidos sem registro de conclusão não devem ser classificados automaticamente como aguardando.

PED05–07 ficam fora do caminho crítico: quantidade de linhas, SKUs, unidades e início efetivo não estão disponíveis na origem atual. Campos opcionais permanecem nulos; produtividade por item e tempo efetivo dependem de dados válidos. Colunas secundárias ficam ocultas por padrão quando não há cobertura. Não somar unidades físicas incompatíveis em análises comerciais.

## Homologação
Não houve execução de testes nesta etapa. Antes de promover à main, concluir revisão estática, verificar sincronização do Core, executar npm run engineering:validate:full e npm run test:e2e. Conferir desktop/mobile, temas claro/escuro, contraste, navegação por teclado, estados vazios/erro, exportações CSV/XLSX/PDF/impressão, filtros, preferências persistentes e isolamento dos perfis. Validar com dados autorizados e comparar totais com o ERP. Registrar evidências vinculadas ao SHA validado. Não considerar merge ou deploy homologados apenas por revisão de código.
