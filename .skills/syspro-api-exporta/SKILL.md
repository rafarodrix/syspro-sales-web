---
name: syspro-api-exporta
description: Use for Syspro export API queries (routes, fields, IIS).
---

# Syspro — API de Exportação (consulta de dados)

API REST do Syspro ERP para **consultar dados** (vendas, estoque, produção, títulos, transporte). Usada pelo `SysproERP Reports` e por análises de suporte. É **leitura** — não emite nem altera nada (emissão é ACBr/e-Frete, fora do escopo desta API).

## URLs — dois formatos (confirmados ao vivo; IIS via DLL)

- **Sem IIS**: `http://servidor:porta/api/exporta/<rota>?dt_inicial=DD/MM/AAAA&dt_final=DD/MM/AAAA`
- **Com IIS**: `http://servidor:porta/sysproserverisapi.dll/api/exporta/<rota>?dt_inicial=DD/MM/AAAA&dt_final=DD/MM/AAAA`
  - ⚠️ Prefixo IIS é **`/sysproserverisapi.dll/api/exporta/...`** — NÃO `/syspro/exporta/api/...` (dá 404).
  - ⚠️ Um mesmo cliente responde **só um** dos formatos — testar os dois (ex.: cliente SUPRA responde apenas SEM IIS; o servidor de dev local com IIS responde via DLL).

## Rotas disponíveis

| Rota | Endpoint | Uso |
|---|---|---|
| Vendas de produto | `produto/venda` | foco do SysproERP Reports |
| Movimentações de estoque | `produto/kardex` | saldo/movimento |
| Produção | `producao` | produzido/previsto |
| Títulos a receber | `receber` | contas a receber |
| Títulos a pagar | `titulo/pagar` | contas a pagar |
| Transporte/rotas | `transporte/rota` | frete |

## Regras
- Datas **DD/MM/AAAA** (não ISO) em `dt_inicial`/`dt_final` — ISO/ano-primeiro → **HTTP 500**.
- Resposta: **JSON array**. Vazio `[]` quando nada no período.
- Datas DENTRO do JSON vêm em **ISO** (`2026-08-01`); valores numéricos como **number**.
- Cada registro traz **`empresa_codigo`** (string: `"1"`, `"2"`, ...) → filtrar por empresa no consumidor. **Não há CNPJ no retorno**; a razão social (`empresa_razao`/`empresa_nome`) pode ser **igual entre empresas** da mesma base.
- **404** = caminho errado (com vs sem IIS). Raiz do site IIS costuma dar **403.14** (sem index — normal).
- **401** no caminho IIS = exige auth Basic (quando o caminho sem IIS é o correto).
- Respostas acima do limite local devem usar `consultarSysproAdaptativamente`, que divide o período ao meio recursivamente até cada janela caber. `obterVendas` e `obterMovimentosEstoque` já aplicam esse padrão automaticamente.

## Campos — rota produto/venda (parcial)
`empresa_codigo`, `empresa_razao`, `nf_cd_grupo_documento`, `nf_ds_grupo_documento`, `nf_numero`, `nf_modelo` (55/65), `nf_dt_emissao`, `nf_forma_pagto`, `cliente_nome`, `cliente_cidade`, `cliente_uf`, `produto_id`, `produto_cd_auxiliar` (normalizado no app como `produto_codigo_auxiliar`), `produto_descricao`, `produto_departamento`, `produto_un`, `produto_qtde`, `produto_vlr_item`, `produto_vlr_custo_aquisicao`, `produto_vlr_custo_reposicao`, `produto_vlr_icms_stb`, `produto_vlr_desconto`, `produto_vlr_frete`, `produto_vlr_seguro`, `produto_vlr_outros`, `produto_vlr_total_item`, `produto_vlr_total_liquido`, `vendedor_nome`.

## Campos — rota produto/kardex (parcial)
`empresa_codigo`, `empresa_nome`, `produto_id_produto`, `produto_codigo_auxiliar`, `produto_descricao`, `produto_marca`, `kardex_data_movimento`, `kardex_qtde_anterior`, `kardex_qtde_movimento`, `kardex_qtde_saldo`, `kardex_cd_grupo_documento`, `kardex_ds_grupo_documento`, `kardex_operacao`, `kardex_modelo_documento`, `kardex_nro_documento`, `participante_nome`, `produto_vlr_total`.

No relatório de Compras, o vínculo venda↔Kardex usa exclusivamente o ID do produto (`produto_id` ↔ `produto_id_produto`). O ID não é exibido; o código auxiliar é a referência visual em telas e relatórios. O custo de aquisição representa o custo puro do item e fica reservado a análises de compras/fornecedores. Margens de venda usam sempre o custo de reposição, que inclui impostos, frete e outras despesas.

Devoluções de venda são movimentos `EDV` do Kardex e devem reduzir quantidade e valor vendido. `EDC` representa devolução de compra e não deve ser abatido das vendas. Não presuma que `produto/venda` contenha EDV; na Mundial essa rota retorna vendas EVP, enquanto EDV está no Kardex.

**Regra de ouro das vendas:** só `EVP` (cupom/PDV) e `EVD` (venda direta) contam como venda. `ENP` é a **emissão da NF-e de uma venda que já foi registrada** (cliente pede a nota depois do cupom) e **não entra em relatório de vendas** — contá-la duplica receita e quantidade. No app ela é classificada como categoria `fiscal` ("Emissão fiscal de venda (NF-e)") só para aparecer no Kardex, nunca somando venda.

## Descobrir a configuração do cliente
1. `appcmd list sites` (Windows/IIS) mostra o site (ex.: site "Syspro", porta 1234, physicalPath `C:\Syspro\Server` com `SysproServer.exe`/`SysproServerISAPI.dll`).
2. Testar os dois prefixos e ver qual responde 200.
3. Hostname pode resolver para IPv6 (`fe80::`) — `curl`/PowerShell `Invoke-WebRequest` funcionam; testar também por IP/localhost.

## Semântica local dos custos (Syspro)
`produto_vlr_custo_aquisicao` é valor da mercadoria junto ao fornecedor; `produto_vlr_custo_reposicao` é o custo efetivo com impostos e despesas incorporados. Preserve os campos e a unidade de origem. Não preencher um com o outro, não recalcular impostos/despesas incorporados e não converter ausência em zero. A média obtida de vendas é referência daquele período, não cotação atual nem compra efetivamente realizada. Consultar [contrato local de custos](../../docs/custos-syspro.md) para cálculo gerencial e rótulos. Essa regra pertence ao Syspro, não ao Engineering Core.
