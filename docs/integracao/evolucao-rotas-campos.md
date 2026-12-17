# Evolução das rotas Syspro para o SysproERP Reports

Análise de lacunas entre o que as rotas `/api/exporta` devolvem e o que os relatórios
do portal precisam. Base: chamadas reais (Mundial) e leitura direta do schema via
`/api/dynamic/query`. Sem dados inventados: cada número abaixo veio de uma consulta.

## Resumo executivo — ordem de impacto

| # | Campo/rota | Onde está o dado | Por que vale |
|---|---|---|---|
| 1 | `produto_marca` em vendas | `PRODUTO.ID_MARCA` → `MARCA.DESCRICAO` | Marca em 100% dos produtos vendidos em dez/1–5 (Mundial); hoje só via dynamic |
| 2 | fator de embalagem / custo na unidade de venda | `UNIDADE.fator_caixa`, `EMBALAGEM_DET.volume`, `PRODUTO.id_embalagem` | Margem corrompida quando custo vem na unidade de compra (KG/SC40). Custo unitário até 42× o preço sem a conversão |
| 3 | itens do pedido | `PEDIDO_PROD` (110 colunas) | 14.547 itens / 6.547 pedidos (Mundial 01–17/12). Rota `venda/pedidos` só devolve cabeçalho (14 campos) |
| 4 | `cliente_codigo`/`cliente_documento` em vendas e títulos | `PARTICIPANTE` | Hoje só `cliente_nome`; qualquer cruzamento (telefone, cadastro) é por nome → homônimos |
| 5 | `nf_serie`, `nf_chave`, `nf_situacao` em vendas | `NF`/`DOCUMENTO` | Identidade fiscal; evita contar cancelada e permite ligar devolução |
| 6 | `valor_total`, `tp_pedido`, `origem`, `empresa_codigo` no pedido | `PEDIDO` | Rota de pedidos não traz discriminador PV/DAV-OR, valor nem código de empresa |
| 7 | `separador` + hora de início da separação | `PEDIDO.ID_SEPARADOR` (0% preenchido) | Tempo real de separação e produtividade por separador |
| 8 | hora e depósito no Kardex | `KARDEX.HR_MOVIMENTO`; `produto_grupo_estoque` só texto "GERAL (1)" | Hoje a hora vem por dynamic; o depósito não é identificado com nome/código |
| 9 | `produto/cadastro` e `participante/cadastro` | `PRODUTO` / `PARTICIPANTE` (+`PARTICIPANTE_FONE`) | Rotas 404; obriga dynamic para telefono/fator/grupo |

---

## 1. `produto/venda` — 30 campos devolvidos

```
empresa_codigo · empresa_razao · nf_cd_grupo_documento · nf_ds_grupo_documento · nf_numero
nf_modelo · nf_dt_emissao · nf_forma_pagto · cliente_nome · cliente_cidade · cliente_uf
fornecedor_nome · fornecedor_codigo · produto_id · produto_cd_auxiliar · produto_descricao
produto_departamento · produto_un · produto_qtde · produto_vlr_item · produto_vlr_icms_stb
produto_vlr_desconto · produto_vlr_frete · produto_vlr_seguro · produto_vlr_outros
produto_vlr_custo_aquisicao · produto_vlr_custo_reposicao · produto_vlr_total_item
produto_vlr_total_liquido · vendedor_nome
```

Falta (com impacto):

- **`produto_marca`** — existe `PRODUTO.ID_MARCA` → `MARCA.DESCRICAO` (361 marcas na
  Mundial; 2.117/2.117 produtos vendidos em 01–05/12 tinham marca). Já contornado via
  dynamic (`src/lib/marcas-produtos.ts`), mas a rota deveria trazer.
- **`produto_fator_embalagem`** e/ou **`produto_vlr_custo_reposicao_un`** (custo já na
  unidade de venda) e **`produto_un_compra`**. Sem isso, margem por item distorce em
  unidade tipo KG/SC40. Ex. de fatores existentes: `UNIDADE.fator_caixa` (CX24=24,
  CX100=100, PT100=0,01), `EMBALAGEM_DET.volume` (ex. `VELAS4X` volume 4).
- **`cliente_codigo` / `cliente_documento`** — para casar com `PARTICIPANTE` e
  `PARTICIPANTE_FONE` sem depender de nome (homônimos). O relatório de clientes já
  exporta telefone por casamento de nome (3.906 itens / 387 clientes, todos com telefone
  em teste, mas frágil).
- **`nf_serie`** — hoje já existe `nf_numero` e `nf_modelo`; série evita colisão de número.
- **`nf_chave`** (44 dígitos) e **`nf_situacao`** (`autorizada`/`cancelada`/`denegada`) —
  integridade: nota cancelada não pode somar faturamento.
- **`cfop` / `natureza_operacao`** — classificação e devolução.
- **`vendedor_id`** — `vendedor_nome` sofre do mesmo problema de homônimo.

## 2. `venda/pedidos` — 14 campos devolvidos

```
numero · ds_participante · dt_venda · hr_venda · dt_entrega · hr_entrega
dt_saida · hr_saida · dt_acerto · hr_acerto · status · status2 · ds_entregador · ds_empresa
```

Falta:

- **itens** — `PEDIDO_PROD` tem 110 colunas e 14.547 itens para 6.547 pedidos
  (Mundial 01–17/12). Campos úteis: `id_produto`, `qtde`, `qtde_dev`, `qtde_entregue`,
  `vlr_venda`, `vlr_total`, `vlr_total_liquido`, `vlr_desconto`, `vlr_custo_aquisicao`,
  `vlr_custo_reposicao`, `devolvido`, `status`. Melhor como rota irmã
  (`GET /api/exporta/venda/pedido-itens?dt_inicial=&dt_final=`) do que array no cabeçalho,
  para não inflar a resposta.
- **`valor_total`** (`PEDIDO.VLR_TOTAL`) — o cabeçalho não traz valor.
- **`empresa_codigo`** — hoje só `ds_empresa` (texto), e o app filtra por código
  normalizado.
- **`tp_pedido`** (`PV`/`DAV-OR`) e **`origem`** (`BALCAO`, `ORCAMENTO`…) — sem isso não
  se separa pedido de orçamento; hoje só via dynamic.
- **`dt/hr_fechamento`** — `PEDIDO.DT_FECHAMENTO`/`HR_FECHAMENTO` (100% preenchidos em
  dez/2026), ao contrário de `dt_acerto/hr_acerto` (0%).
- **`separador`** — `PEDIDO.ID_SEPARADOR` existe mas está 0/5.262 preenchido (em ajuste
  pelo Syspro); o app já expõe o campo (`separador: null` até gravar).
- **`hora_inicio_separacao`** — **não existe no ERP**; precisa ser gravada quando o
  pedido entra em `EM SEPARACAO` (proposta no `syspro-rota-venda-pedido.md`).
- **`participante_documento`** e **`numero_nf`** (`PEDIDO.NFCE`) — identidade e vínculo
  com a nota.

## 3. `produto/kardex` — 18 campos

```
empresa_codigo · empresa_nome · participante_nome · produto_id_produto · produto_codigo_auxiliar
produto_descricao · produto_marca · produto_grupo_estoque · produto_vlr_total
kardex_data_movimento · kardex_qtde_anterior · kardex_qtde_movimento · kardex_qtde_saldo
kardex_nro_documento · kardex_cd_grupo_documento · kardex_ds_grupo_documento
kardex_operacao · kardex_modelo_documento
```

Falta:

- **hora do movimento** (`KARDEX.HR_MOVIMENTO`) — hoje buscada por dynamic para ordenar
  entradas/saídas do mesmo dia (sem ela, o "último saldo" do dia pode ser o do meio).
- **depósito** (`deposito_codigo`/`deposito_nome`) — o campo `produto_grupo_estoque` vem
  como texto (`GERAL`, `GERAL (1)`, `GERAL (2)`) e o app soma por depósito por heurística
  de parêntese. Com o código/nome do depósito, saldo e giro ficam exatos.
- **custo unitário no movimento** (opcional; alguns relatórios usam custo de reposição
  do produto).
- **`produto_id`** já em GUID; falta `produto_un` no Kardex (unidade do movimento).

## 4. `titulo/pagar` (12) e `titulo/receber` (13)

```
pagar:  empresa_codigo · empresa_razao · fornecedor_nome · titulo_numero · titulo_dt_emissao
        titulo_dt_vencimento · titulo_dt_baixa · titulo_valor · titulo_acrescimo
        titulo_desconto · titulo_vlr_pago · titulo_forma_pagto
receber: idem + cliente_nome · titulo_tipo
```
Falta: **`cliente_codigo`/`fornecedor_codigo`** (só nome), **`titulo_situacao`**
(aberto/baixado/vencido), **`titulo_parcela`**, **`titulo_nf_numero`** (vínculo com a
venda), **`titulo_portador`/banco** (para conciliação). Volume: 119 títulos a pagar e
927 a receber em 01–03/12 na Mundial.

## 5. Rotas que respondem 404 e fariam diferença

- `produto/cadastro` — unidade, embalagem/fator, marca, grupo, departamento, situação.
  Com ela, o portal para de enriquecer por dynamic (marca/fator/telefone).
- `participante/cadastro` (ou ampliar `participante/cnpj/:cnpj`) — documento, telefone,
  e-mail, endereço. `PARTICIPANTE_FONE` já dá telefone por dynamic.
- `produto/estoque` / `produto/saldo` — saldo por depósito (hoje só Kardex 31 dias).
- `produto/unidade` — fator de cada unidade (`UNIDADE.fator_caixa`).

## 6. O que já dá para fazer sem mudar o Syspro (via `dynamic/query`)

- **Marca em vendas** — implementado (`src/lib/marcas-produtos.ts`), Mundial 99,8% das
  linhas, Casa do Produtor 97% (atenção: 739 linhas com marca `"..."` — dado do ERP).
- **Itens do pedido** — `PEDIDO_PROD` por `ID_PEDIDO` (já testado: pedido 636831 →
  SP1068 etc.).
- **Telefone do cliente** — `PARTICIPANTE_FONE` (por nome ou id).
- **Hora do Kardex** — `KARDEX.HR_MOVIMENTO` (já usado).
- **Fator de embalagem** — `UNIDADE.fator_caixa` + `EMBALAGEM_DET.volume` (dados parciais;
  validação caso a caso antes de prometer conversão).

## 7. Sugestão de sequência de solicitação à Trilink

1. `produto_marca` em `produto/venda` (já contornado no app; oficializar).
2. `produto_fator_embalagem` (+ `unidade_compra`) ou custo já na unidade de venda.
3. `cliente_codigo`/`cliente_documento` em vendas e títulos.
4. `nf_serie`, `nf_chave`, `nf_situacao` em vendas.
5. Pedido: `itens` (nova rota `venda/pedido-itens`), `valor_total`, `tp_pedido`, `origem`,
   `empresa_codigo`, `dt/hr_fechamento`, `separador`, `inicio_separacao`.
6. Kardex: `hora` e `deposito_codigo/nome`.
7. `produto/cadastro` e `participante/cadastro` (elimina boa parte do SQL dinâmico).
