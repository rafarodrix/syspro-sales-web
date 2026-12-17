# Levantamento — campos a solicitar nas rotas `exporta` (vendas e pedidos)

Origem: pedido do usuário (marca em vendas; itens de pedido com as mesmas informações
de vendas; status do item e status do pedido para identificar cancelamento) + sondagem
ao vivo no Syspro da Mundial (01–17/12/2026) e leitura do schema por `dynamic/query`.

## 1. `GET /api/exporta/produto/venda` — campos a adicionar

Hoje devolve 30 campos. Nenhum deles diz marca, cliente identificado, chave/nota fiscal
ou fator de embalagem.

| Campo solicitado | Origem no Syspro | Tipo | Status hoje |
|---|---|---|---|
| `produto_marca` | `PRODUTO.ID_MARCA` → `MARCA.DESCRICAO` | texto | ausente na rota; existe no ERP (Mundial: 361 marcas; 100% dos 2.117 produtos vendidos em 01–05/12 tinham marca) |
| `cliente_codigo` | participante da nota | texto/GUID | só `cliente_nome` |
| `cliente_documento` | participante (CNPJ/CPF) | texto | ausente |
| `nf_serie` | série da NF | texto | só `nf_numero` e `nf_modelo` |
| `nf_chave` | chave de acesso 44 dígitos | texto | ausente |
| `nf_situacao` | autorizada/cancelada/denegada | texto | ausente — evita somar nota cancelada |
| `cfop` | CFOP do item | texto | ausente (útil para devolução e classificação) |
| `produto_fator_embalagem` | fator de conversão unidade de compra → venda | número | ausente (existe em `UNIDADE.fator_caixa`: CX24=24, CX100=100, PT100=0,01; `EMBALAGEM_DET.volume`: VELAS4X=4) |
| `produto_un_compra` | unidade de compra (quando difere da venda) | texto | ausente |
| `vendedor_id` | `USUARIO.ID_USUARIO` | GUID | só `vendedor_nome` |
| `fornecedor_codigo` / `fornecedor_nome` | `PRODUTO.ID_PARTICIPANTE_FOR` → participante | texto | **existe nos builds novos**, falta nos antigos; pedir garantido em todos |
| `produto_grupo_estoque` | `PRODUTO` grupo de estoque | texto | ausente (hoje só via Kardex) |

Prioridade: `produto_marca` → `cliente_codigo`/`cliente_documento` → `nf_serie`/`nf_chave`/`nf_situacao` → `produto_fator_embalagem` → `cfop`.

## 2. `GET /api/exporta/venda/pedidos` — cabeçalho

**Já existe e funciona:** `status` e `status2` (amostra 01–03/12: FECHADO 1.072 /
ABERTO 322 / CANCELADO 157; status2 ENTREGUE 1.072 / PENDENTE 387 / DESISTENCIA 92).
Também: `numero`, `ds_participante`, `dt_venda`, `hr_venda`, `dt_entrega`, `hr_entrega`,
`dt_saida`, `hr_saida`, `dt_acerto`, `hr_acerto`, `ds_entregador`, `ds_empresa`.

Falta no cabeçalho:

| Campo solicitado | Origem | Status / evidência |
|---|---|---|
| `empresa_codigo` | `EMPRESA.CD_EMPRESA` | só vem `ds_empresa` (texto) |
| `valor_total` | `PEDIDO.VLR_TOTAL` | 100% preenchido (6.758/6.758 em 01–17/12) |
| `tp_pedido` | `PEDIDO.TP_PEDIDO` (`PV`/`DAV-OR`) | 100% preenchido; separa pedido de orçamento |
| `origem` | `PEDIDO.ORIGEM` (`BALCAO`, `ORCAMENTO`…) | 100% preenchido |
| `dt_fechamento` / `hr_fechamento` | `PEDIDO.DT_FECHAMENTO`/`HR_FECHAMENTO` | 100%/99,9% preenchidos; `dt_acerto` que vem na rota é 0% |
| `separador` | `PEDIDO.ID_SEPARADOR` → `USUARIO.NOME` | **já está sendo gravado**: 15/12 331/495 · 16/12 388/507 · 17/12 364/495 (antes 0) |
| `participante_documento` | `PEDIDO.PARTICIPANTE_DOCUMENTO` | 100% preenchido |
| `numero_nf` | `PEDIDO.NFCE` | 100% preenchido |
| `motivo_cancelamento` | `PEDIDO.MOTIVO_CANCELAMENTO` | existe (ex.: “CLIENTE CANCELOU”, “ERRO PREENCHIMENTO DOS DADOS”); esporádico |
| `vendedor_nome` / `vendedor_id` | pedido | ausente na rota |
| `qtd_itens` / `qtd_pecas` | contagem/soma em `PEDIDO_PROD` | ausente (calculado pelo portal) |
| `tp_pagto` / `ind_pagamento` | `PEDIDO` | 99%/94% preenchidos — forma/indicador de pagamento do pedido |
| `hora_inicio_separacao` | **não existe no ERP** | precisa ser gravada quando o pedido entra em `EM SEPARACAO` |
| `dt_cancelamento` / `hr_cancelamento` | **não existe campo específico** | `dt_alteracao`/`hr_alteracao` existem 100% mas são alteração genérica |

## 3. Nova rota: itens do pedido — `GET /api/exporta/venda/pedido-itens` (ou `itens[]` no pedido)

Recomendação: **rota irmã** com filtro por `dt_inicial`/`dt_final` (não array dentro do
pedido, para não inflar 40 MB). Tabela: `PEDIDO_PROD` (110 colunas), ligada por
`ID_PEDIDO`.

Evidência de volume: Mundial 01–17/12/2026 = **14.954 itens em 6.758 pedidos**.

Campos por item (“mesmas informações que temos em vendas”):

| Campo | Origem | Observação |
|---|---|---|
| `numero` (pedido) | `PEDIDO.NUMERO` | vínculo com o cabeçalho |
| `empresa_codigo` | `EMPRESA.CD_EMPRESA` | |
| `ordem` | `PEDIDO_PROD.ORDEM` | ordem do item no pedido |
| `id_pedido_prod` | `PEDIDO_PROD.ID_PEDIDO_PROD` | identidade do item |
| `produto_id` | `PEDIDO_PROD.ID_PRODUTO` | GUID do produto |
| `produto_cd_auxiliar` | `PRODUTO.CD_AUXILIAR` | |
| `produto_descricao` | `PRODUTO.DESCRICAO` | |
| `produto_departamento` | `PEDIDO_PROD.ID_DEPARTAMENTO`/`PRODUTO` | |
| `produto_un` | `PEDIDO_PROD.ID_PRODUTO_UNIDADE` → `UNIDADE` | |
| `produto_marca` | `PRODUTO.ID_MARCA` → `MARCA.DESCRICAO` | |
| `qtde` | `PEDIDO_PROD.QTDE` | |
| `qtde_entregue` | `PEDIDO_PROD.QTDE_ENTREGUE` | existe; 0 no recorte (não usado nessa base) |
| `qtde_dev` | `PEDIDO_PROD.QTDE_DEV` | existe; 0 no recorte |
| `devolvido` | `PEDIDO_PROD.DEVOLVIDO` | existe; `NAO` em 14.954/14.954 |
| `vlr_venda` | `PEDIDO_PROD.VLR_VENDA` | valor unitário |
| `vlr_total` | `PEDIDO_PROD.VLR_TOTAL` | total do item (bruto) |
| `vlr_total_liquido` | `PEDIDO_PROD.VLR_TOTAL_LIQUIDO` | final |
| `vlr_desconto` | `PEDIDO_PROD.VLR_DESCONTO` | |
| `vlr_frete` | `PEDIDO_PROD.VLR_FRETE` | |
| `vlr_acrescimo` | `PEDIDO_PROD.VLR_ACRESCIMO` | |
| `vlr_custo_aquisicao` | `PEDIDO_PROD.VLR_CUSTO_AQUISICAO` | |
| `vlr_custo_reposicao` | `PEDIDO_PROD.VLR_CUSTO_REPOSICAO` | |
| `vendedor_nome` / `id_vendedor` | `PEDIDO_PROD.ID_VENDEDOR` → `USUARIO` | |
| **`status`** | `PEDIDO_PROD.STATUS` | **crítico** — ver abaixo |
| `status2` | `PEDIDO_PROD.STATUS2` | `ABERTO` na amostra |
| `motivo_cancelamento` | `PEDIDO_PROD.MOTIVO_CANCELAMENTO` | existe; 0 no recorte |
| `obs` | `PEDIDO_PROD.OBS` | |

**Não existem em `PEDIDO_PROD`:** `vlr_seguro` e `vlr_outros` (só `vlr_frete` e
`vlr_acrescimo`). Se precisar de “valor final = bruto − desconto + frete + seguro + outros”,
pedir a inclusão desses dois ou usar `vlr_total_liquido`.

### Por que `status` do item é obrigatório

`PEDIDO_PROD.STATUS` tem três valores na amostra (01–17/12):
```
FECHADO 8.605 · ABERTO 3.695 · CANCELADO 2.655
```
Cruzando com o status do pedido:
```
pedido FECHADO   → item FECHADO 8.605 · item CANCELADO 1.350   ← cancelamento parcial!
pedido ABERTO    → item ABERTO 3.679 · item CANCELADO   232
pedido CANCELADO → item CANCELADO 1.073
pedido LANCANDO  → item ABERTO     15
```
Exemplos: pedido 640965 (FECHADO) com item **CANCELADO**; 640311; 636831.
Sem o status do item, o relatório contaria receita de itens cancelados dentro de
pedidos normais. O status do pedido sozinho não resolve.

## 4. Outras possibilidades (além do pedido)

- **Data/hora do cancelamento** — não existe campo dedicado; `PEDIDO.DT_ALTERACAO/HR_ALTERACAO`
  existem 100% mas são alteração genérica. Vale pedir `dt/hr_cancelamento` se quiser tempo
  até o cancelamento.
- **`venda/pedidos`: forma de pagamento** (`TP_PAGTO`/`IND_PAGAMENTO` 99%/94%) — análise por
  forma de pagamento de pedido.
- **`produto/kardex`: `hora` (`KARDEX.HR_MOVIMENTO`) e `depósito`** (código/nome) — hoje o
  portal lê a hora por `dynamic/query` e o depósito só por heurística de texto `GERAL (1)`.
- **`titulo/pagar` e `titulo/receber`:** `cliente_codigo`/`fornecedor_codigo`,
  `titulo_situacao`, `titulo_parcela`, vínculo com a NF.
- **Rotas 404 que eliminariam boa parte do SQL dinâmico:** `produto/cadastro` (marca, fator,
  grupo, unidade), `participante/cadastro` (documento, telefone), `produto/estoque`/`saldo`.
- **Regras de retorno a combinar:** datas `AAAA-MM-DD` (ou ISO) e horas `HH:MM:SS`; campos
  opcionais como `null` quando não houver; nunca omitir chave para não confundir com ausência.

## 5. O que não precisa pedir

- `status` e `status2` do **pedido** — já vêm em `venda/pedidos`.
- `separador` — já está sendo gravado no ERP desde 15/12; só falta expor na rota oficial
  (o app já lê por `dynamic/query`).
- `produto_marca` em compras/estoque — já vem em `produto/kardex` (100% no recorte).
