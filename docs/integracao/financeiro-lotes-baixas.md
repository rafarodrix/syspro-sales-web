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
