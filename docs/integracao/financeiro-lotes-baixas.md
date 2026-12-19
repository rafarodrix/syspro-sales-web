# Financeiro: lote, baixa parcial e projeção

## Evidência observada (Mundial, dez/2026)

- `titulo/receber` e `titulo/pagar` filtram pela **emissão** na janela `dt_inicial`/`dt_final`; o relatório ERP de recebimentos quitados enviado pelo usuário filtra pela **data da baixa**. Não comparar os totais dessas consultas como se tivessem o mesmo universo.
- `titulo/receber` expõe `titulo_numero`, emissão, vencimento, baixa, valor da linha, acréscimo, desconto, valor pago, forma e empresa. **Não expõe** ID do título/detalhe, parcela, lote, ID da baixa, saldo do lote, haver ou timestamp da baixa. `titulo/pagar` também não expõe esses identificadores.
- Documento `045427`: uma linha de baixa com valor pré-baixa 932,90 e baixa de 632,90 em 17/12, além de outra linha aberta de 300,00 com o mesmo documento/vencimento. O PDF confirma as duas linhas. **Uma linha com baixa não prova que o documento inteiro foi quitado.**
- No Firebird dessa instalação existem `TITULO`, `TITULO_RECEBER`, `TITULO_PAGAR`, `TITULO_BAIXADO`, `TITULO_BAIXADO_TITULO` e `TITULO_BAIXADO_PAGTO`. No exemplo, `TITULO_BAIXADO_TITULO.ID_TITULO_DET` aponta para `TITULO_RECEBER.ID_TITULO_RECEBER`; o `NRO_LOTE` da baixa coincide com o `NRO_LOTE` de uma nova linha de título em aberto de 300,00. O número de documento se repete em IDs de título distintos. **Essa observação é de um caso, não um contrato universal de vínculo.**
- Documento `045078` apareceu em sucessivas linhas do mesmo número, com valores pré-baixa decrescentes, mas IDs de título/lote distintos. O PDF também apresenta pagamentos parciais e linhas com valor pago zero. Haver pode compor a liquidação sem entrada de caixa.

## Comportamento seguro implementado no Reports

- `titulo_dt_baixa` preenchido classifica **o registro** como `baixado`, não o documento como quitado. O modo de consulta `pagos` mantém seu identificador antigo para compatibilidade, porém a UI mostra "Baixas registradas (inclusive parciais)".
- Saldos de linhas ainda abertas entram no aging e nos vencimentos projetados; linhas baixadas não entram de novo nesse saldo. A projeção é **parcial**, restrita às emissões consultadas, não ao universo de vencimentos da empresa.
- `valorTotal` do resumo soma valores das **linhas** devolvidas (inclusive valor antes de cada baixa); não é o valor original deduplicado de títulos. `valorPago` soma o campo declarado na API, não é comprovante de entrada de caixa. A tela explicita essas limitações.

## Contrato necessário para conciliação e projeção completas (solicitação ao mantenedor Syspro)

Confirmar, para **receber e pagar separadamente**:

1. Chave imutável da obrigação e da parcela: ID de título, ID do detalhe, empresa, documento, `nro_parcela`, `qtd_parcela` e a relação entre títulos gerados por baixa parcial. O número textual do documento **não** identifica sozinho uma obrigação.
2. Evento de baixa: ID único, ID do detalhe baixado, ID do lote, data/hora, valor devido antes da baixa, valor pago, desconto/acréscimo, haver, estorno/cancelamento e saldo remanescente após baixa. Confirmar semântica de `vlr_pendente` e `ativo` nos lançamentos estornados.
3. Consulta de **saldos em aberto por vencimento** e consulta de **movimentos por data da baixa**, ambas paginadas e com corte temporal explícito. A rota atual por emissão não cobre títulos antigos que vencem na janela nem baixas de títulos emitidos antes dela.
4. Validação com os documentos `045427` (baixa parcial e novo saldo), `045078` (múltiplas baixas), um título integralmente quitado, um estornado e exemplos equivalentes em contas **a pagar**. Conferir totais em dinheiro separadamente dos haveres e descontos.

Até esse contrato ser confirmado, não inferir parcela/lote por documento + vencimento, não marcar documento como quitado apenas por `dt_baixa` e não divulgar previsão de caixa completa usando só a rota por emissão.

## Revisão de interface e projeções (18/12/2026)

### Alterações desta rodada
- Normalização monetária: `932.90` preserva ponto decimal; `1.234,56` e `1,234.56` também passam a ser aceitos. Não converter silenciosamente moeda inválida em valor financeiro confirmado; a validação final deverá conferir o formato efetivo da API.
- Aging: títulos abertos sem data de vencimento aparecem na faixa `Sem vencimento`; não entram em `A vencer` nem na projeção de 7/30 dias. Invariante: saldo aberto = vencido + a vencer + sem vencimento.
- Contas a Pagar/Receber: filtros locais por prazo (vencidos, hoje, próximos 7/30 dias, sem vencimento) e forma de pagamento/baixa, preservando a consulta por **emissão** existente no backend.
- Indicadores globais continuam relativos ao conjunto consultado; status informa quantos registros permanecem visíveis. Os totais do rodapé seguem os filtros locais.
- Tabela premium compacta usa DataTable do Core, com valor, emissão, baixa, forma, desconto e acréscimo configuráveis no painel de colunas, sem descarte dessas informações na exportação.
- Projeções são **saldos conhecidos nas emissões consultadas**, não previsões probabilísticas, compromissos garantidos nem movimentos bancários. Confrontar com os casos de baixa parcial antes de qualquer homologação.

### Filtros futuros dependentes da API
- Vencimento como filtro **de origem**, independente da emissão, com paginação e indexação.
- Movimentos efetivos por data de baixa, com identificador da baixa, origem dinheiro/haver e estorno.
- Parcela/lote, centro de custo, banco/carteira, vendedor, situação da conciliação, baixas parciais por título e agrupamento por obrigação.
- Previsão de fluxo de caixa completa e probabilística somente depois que uma API de saldos por vencimento (incluindo emissões antigas) estiver disponível e o contrato de juros, abatimentos e estornos for homologado.

### Validação obrigatória
- Conferir títulos 045427 e 045078, outros pagos, vencidos e sem vencimento nas duas categorias.
- Validar formatos de moeda da API, eventuais registros negativos, juros/desconto e tolerâncias de centavos.
- Conferir datas no fuso de São Paulo, faixas 0/30/60/90, uso conjunto de filtro por faixa e prazo, busca, formas, sessão, desktop/mobile e exportações.
- Executar lint, typecheck, Vitest, build, Playwright e conciliação ERP antes do merge/deploy.

### Ajustes adicionais da revisão
- O atraso é avaliado com referência ao dia civil de `America/Sao_Paulo`, inclusive quando UTC já passou da meia-noite e o Brasil permanece no dia anterior; regressão incluída.
- A ausência de `titulo_vlr_pago` não usa `valor_total` como substituto: valor original e valor efetivamente baixado não são equivalentes.
- Registros abertos com saldo zero não aumentam a contagem de títulos vencidos ou as faixas de aging, mas continuam visíveis para conferência e sem classificação automática de quitação.
- Faixas de vencimento são roláveis no celular, evitando estender verticalmente a tela por muitos botões.

## Refinamento incremental UI/UX — dados atuais (18/12/2026)
- Prioridade: manter interface de Contas a Pagar/Receber compacta, sem introduzir campos sintéticos não observados ou criar componentes paralelos ao Engineering Core.
- Filtros de situação/prazo incluem **pagamento parcial informado** (linha aberta com `titulo_vlr_pago > 0` e `saldo > 0`), saldos zerados sem baixa, vencidos, hoje e próximas janelas. Os rótulos informam tanto a existência de pagamento quanto vencimento, sem afirmar quitação da obrigação.
- Chips de aging ocultam faixas sem registros, salvo a faixa ativa; a seleção de chips desativa o filtro conflitante de prazo. Os chips são roláveis no celular.
- Tabela mantém participante, documento, vencimento, valor, baixado, saldo e situação para conferência; no modo de baixas apresenta a data de baixa por padrão. Acréscimos/descontos e outros detalhes seguem acessíveis por personalização.
- Ordenação inicial: vencimento crescente para saldos em aberto e data de baixa decrescente para registros de baixa; preferências explícitas do usuário prevalecem.
- Texto e contagem usam **registros/linhas**, não quantidade de obrigações únicas, pois a API não expõe chave estável da parcela. Total do filtro usa saldo das linhas visíveis, não substitui KPIs do universo consultado.
- Linha com saldo zero sem evento de baixa continua visível para auditoria e é excluída das projeções e do aging positivo.
- A troca do modo e do período efetivo sinaliza consulta desatualizada; alternar entre período padrão e personalizado não deve sugerir que o resultado anterior já representa o novo universo.
- Sem novas dependências, mudança de schema ou consulta adicional; avaliar novas projeções e evolução de fontes somente quando a API oferecer saldos por vencimento e eventos de baixa com IDs.
- **Gates pendentes:** lint, TypeScript, Vitest, build, visual desktop/mobile/PWA, exportações e conciliação real com o Syspro; nenhum merge nem deploy autorizado nesta rodada.

## Refinamento de consistência pré-homologação (18/12/2026)
- `titulos.ts` é a única fonte para **faixas de atraso, filtros por prazo e projeções**. A tela não replica condições de faixa 0/30/60/90 dias.
- `tituloEmFaixaAging`: filtra a tabela com a mesma regra que classifica e soma `faixasAging`; títulos baixados e saldo zero não entram no aging, embora permaneçam disponíveis no universo consultado.
- `tituloNoPrazo`: classifica vencidos, hoje, 7/30 dias, sem vencimento, saldo zero e pagamento parcial informado sem presumir quitação.
- `projetarSaldoVencimentos`: apenas saldo positivo com vencimento no intervalo inclusivo `hoje..hoje+6/29 dias` das **emissões efetivamente consultadas**; exclui baixas e saldos zerados.
- Datas inválidas (como 30/02 ou 31/11) não são convertidas silenciosamente em outro dia; ficam sem data válida, exigindo conferência da origem na homologação.
- Testes de consistência verificam somas e quantidades entre aging, filtros e projeções; também há casos de pagamento parcial, baixa, saldo zero e datas impossíveis.
- **Pendente:** executar a suíte real e checar integração com API, UI desktop/mobile, séries de períodos, PDF/CSV/XLSX e amostras Mundial. Sem autorização para alegar validação ou merge.

## Fechamento de interface pré-homologação
- Os totais da tabela e do resumo local agora utilizam uma única função (`totaisRecorteTitulos`) para linhas filtradas. Em modo de baixas, destacam valores efetivamente informados como baixados; em modo aberto, destacam saldos pendentes, evitando um cartão de saldo zero irrelevante no modo de baixas.
- Essa função **não** consolida títulos por documento: seu propósito é exclusivamente totalizar os registros retornados e filtrados. Testes incluem duas linhas do mesmo documento, uma aberta com pagamento parcial e outra com baixa registrada.
- Os indicadores globais continuam referidos a todo o universo consultado; o resumo local é o recorte filtrado. Rótulos e números de documentos não afirmam quitação integral.
- Gate de finalização: validar lint, TypeScript, testes, build, diferenças visuais desktop/mobile/PWA, estados de cache, dados reais e exportações; merge/deploy não realizados por esta rodada.

## Refinamento visual do Financeiro conforme Engineering Core (19/12/2026)
**Motivação:** tela de Contas a Receber/Pagar com redundância de seleção do período, duas representações concorrentes do vencimento (chips de aging + seletor de prazo), forma de pagamento sempre visível e parágrafos/diagnósticos excessivos.

### Implementação UI no consumidor
- Uma única barra de **consulta**: situação (Em aberto / Baixas / Todos), período de emissão recolhido em `FiltrosPopover` e botão Consultar. O painel de período diferencia janela padrão de ±6 meses e datas personalizadas; não replica o botão de consulta do seletor de datas. Alteração do período não consulta automaticamente; filtros aplicados são visíveis na meta e aviso de consulta desatualizada.
- Uma barra de **exploração local**: Global Search sempre visível, um `FiltrosPopover` do Core para situação/prazo (inclusive faixas aging) e forma; chips `FiltrosAtivos` individualmente removíveis. Removida a faixa horizontal duplicada de aging e os seletores independentes que antes concorriam por espaço.
- Limpar filtros avançados não apaga a busca textual. Faixas de aging mantêm os valores e contagens no seletor, evitando a apresentação simultânea de dois filtros de vencimento.
- Contexto financeiro em uma nota curta com explicação no title. Indicadores e totais financeiros não mudam; valores globais continuam do universo da consulta por emissão. A linha de status apresenta somente contagem do recorte e saldo ou valor baixado.
- Bloco repetido de diagnósticos (contagem e soma bruta das linhas) retirado da página. Ranking de maiores saldos por participante preservado em detalhe recolhível após a tabela.
- Campos que a API não entrega não aparecem como filtros falsos (banco, centro de custo, parcela/lote, liquidação por data de baixa); expansão dependerá de contrato da API.

### Homologação
- Conferir UX de `FiltrosPopover` e `FiltroRelatorio` dentro do Drawer, inclusive foco/teclado, scroll mobile, temas e troca de empresa.
- Verificar janela padrão e personalizada (inclusive datas inválidas), aviso de recorte não consultado, paginação/ordenação da tabela, chips de remoção, busca e exportação conforme filtros.
- Rodar lint, TypeScript, Vitest, build e `engineering:validate:alignment`; o código foi alterado apenas no PR de UI, não homologado em navegador e não integrado à main.

### Conferência com repositório oficial Engineering Core
Repositório `rafarodrix/Engineering-Core`, revisão `c885e2bd0b19c4e4a251e54dd7ec13e14a37aa1f`:
- `profiles/web-first-product-design.md`: ações frequentes acessíveis, sem navegação/controles redundantes, conteúdo adaptativo, filtros aplicados visíveis, estados de consulta e companhia autorizada. Priorizar reflow e teclado em 320/390px.
- `skills/engineering-quality/references/ui/design-system.md`: usar Drawer/dialog acessível existente, 44px como alvo ergonômico touch e foco visível; manter semântica de status sem cor isolada.
- `knowledge/domains/finance/formulas.json` não define fórmulas canônicas financeiras; `knowledge/domains/finance/records.json` contém somente estudo candidato de fluxo de caixa. Portanto o Core **não** fornece catálogo próprio de filtros de Contas a Pagar/Receber. Filtros são responsabilidade do consumidor, com UI compartilhada e contrato Syspro.

## Alinhamento da navegação de filtros às demais telas (19/12/2026)

### Correção de UX solicitada após a revisão visual
- Contas a Pagar e Contas a Receber adotam **exatamente o componente `DateRangeFilter` já usado em Vendas, Compras e Relatórios**, diretamente na barra superior (`SearchToolbar`). O seletor de período apresenta atalho, intervalo de datas e Consultar no mesmo local, sem drawer/painel lateral.
- A janela inicial continua sendo `periodoPadraoTitulos()` (emissões nos seis meses anteriores e seis meses seguintes), para não esconder saldos de títulos emitidos antes do mês vigente. O usuário pode escolher `Este mês` e os outros atalhos diretamente no seletor comum. `semLimiteDias` preserva a janela financeira acima de 366 dias que as consultas comerciais limitam; backend mantém o escopo atual.
- Os filtros locais **também não usam drawer**: busca global, Situação e vencimento (inclusive faixas de aging num único seletor) e Forma aparecem em linha; faixas redundantes e chips de filtros duplicados foram removidos.
- O `DataFilterBar` mantém o campo de busca, limpeza interna do texto e botão Limpar apenas quando há filtros de prazo/forma aplicados. A limpeza dos filtros não altera o texto de busca, e a busca possui seu próprio botão X.
- Mudanças de situação ou edição manual de datas requerem nova consulta; atalhos de data seguem o comportamento compartilhado do `DateRangeFilter`, que dispara a consulta de forma compatível com outras telas.
- Nenhuma fórmula de título, aging, pagamento parcial, baixas ou projeções foi alterada nesta entrega; os totais da página continuam representando somente títulos emitidos na janela consultada.

### Homologação pendente
Verificar desktop 1366px, mobile 320/390px, teclado e focus, lista de atalhos e `Este mês`, intervalo financeiro maior que 366 dias, mudança de modo, pesquisa/seletores e exportações. Rodar lint, typecheck, Vitest, build e validação de alinhamento no SHA final antes do merge. Nenhum teste foi executado nesta sessão.

### Revisão fina com o Engineering Core — complementos
- O componente único `DateRangeFilter` ganhou a opção retrocompatível `presetsExtras`. O Financeiro oferece o atalho `±6 meses`, que identifica corretamente sua janela inicial, sem mostrar o rótulo genérico `Personalizado`. As demais rotas continuam com as opções atuais, sem alterá-las.
- Um aviso textual de consulta **desatualizada** distingue explicitamente o filtro editado dos resultados ainda exibidos. Usa token semântico de atenção e `role=status`, sem depender somente da cor.
- Contas a Pagar e Receber agora aceitam pela URL períodos financeiros válidos maiores que 366 dias com `erroPeriodoSemLimite`, em paridade com o seletor de datas da própria página; as consultas comerciais continuam com seu limite existente.
- Conferência estática com `rafarodrix/Engineering-Core`: componentes compartilhados, estado de consulta explícito, touch targets, foco e temas; testes reais em navegador/CI ainda necessários. Não foi feita alteração nas fórmulas financeiras ou na classificação de baixa parcial.
