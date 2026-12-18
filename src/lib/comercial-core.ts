import { custoTotalLinhaSyspro } from "@/lib/custo-venda-syspro";
import { movimentoNoGrupoConfigurado, normalizarGrupoEstoque } from "@/lib/grupo-estoque";
import type { MovimentoKardex } from "@/lib/kardex";
import type { VendaProduto } from "@/lib/syspro-api";
import { calcularDemandaLiquida, calcularPercentual, normalizarCodigoProduto, paraNumero, valorLiquidoItem } from "@/lib/metricas-negocio";

export type PeriodoComercial = { inicial: string; final: string };
export type TotaisDevolucao = { quantidadeDevolvida: number; valorDevolvido: number };
export interface AcumuladorVendaComercial {
  quantidadeVendida: number;
  valorVendido: number;
  totalCustoAquisicao: number;
  totalCustoReposicao: number;
  quantidadeComCustoAquisicao: number;
  quantidadeComCustoReposicao: number;
}

/** Preserva a metodologia de compras; não equivale ao custo convertido por unidade de venda. */
export function acumularVendaComercial(atual: AcumuladorVendaComercial, venda: VendaProduto): void {
  const quantidade = paraNumero(venda.produto_qtde);
  atual.quantidadeVendida += quantidade;
  atual.valorVendido += valorLiquidoItem(venda);
  const custoAquisicao = custoTotalLinhaSyspro(venda, "aquisicao");
  const custoReposicao = custoTotalLinhaSyspro(venda, "reposicao");
  if (custoAquisicao !== null) {
    atual.totalCustoAquisicao += custoAquisicao;
    atual.quantidadeComCustoAquisicao += quantidade;
  }
  if (custoReposicao !== null) {
    atual.totalCustoReposicao += custoReposicao;
    atual.quantidadeComCustoReposicao += quantidade;
  }
}

export function ehEdvNoPeriodo(movimento: MovimentoKardex, periodo: PeriodoComercial): boolean {
  const data = movimento.dataMovimento.slice(0, 10);
  return movimento.grupoDocumento.trim().toUpperCase() === "EDV" && data >= periodo.inicial && data <= periodo.final;
}

/** Compatibilidade com a regra existente: agrupa por produto/documento/grupo
 * normalizado e contabiliza somente a primeira ocorrência do documento por
 * produto. Não atribui devoluções a clientes/vendedores sem vínculo original.
 * Recebe exclusivamente movimentos de uma empresa autorizada.
 */
export function agregarDevolucoesComerciais(movimentos: readonly MovimentoKardex[], periodo: PeriodoComercial, grupo?: string | null): Map<string, TotaisDevolucao> {
  const elegiveis = movimentos.filter(m => ehEdvNoPeriodo(m, periodo) && movimentoNoGrupoConfigurado(m.grupoEstoque, grupo));
  const porDocumento = new Map<string, { quantidade: number; valor: number }>();
  const chaveDocumento = (m: MovimentoKardex) => `${normalizarCodigoProduto(m.produtoIdProduto, "")}:${m.documento}:${normalizarGrupoEstoque(m.grupoEstoque)}`;
  for (const m of elegiveis) {
    const chave = chaveDocumento(m);
    const atual = porDocumento.get(chave) ?? { quantidade: 0, valor: 0 };
    atual.quantidade += m.quantidadeMovimentada;
    atual.valor += m.valorTotal;
    porDocumento.set(chave, atual);
  }
  const totais = new Map<string, TotaisDevolucao>();
  const documentos = new Map<string, Set<string>>();
  for (const m of elegiveis) {
    const id = normalizarCodigoProduto(m.produtoIdProduto, "");
    if (!id) continue;
    const vistos = documentos.get(id) ?? new Set<string>();
    if (vistos.has(m.documento)) continue;
    vistos.add(m.documento);
    documentos.set(id, vistos);
    const saldo = porDocumento.get(chaveDocumento(m))!;
    if (saldo.quantidade <= 0) continue;
    const total = totais.get(id) ?? { quantidadeDevolvida: 0, valorDevolvido: 0 };
    total.quantidadeDevolvida += saldo.quantidade;
    total.valorDevolvido += Math.max(0, Math.abs(saldo.valor));
    totais.set(id, total);
  }
  return totais;
}

export function calcularIndicadoresComerciais(item: AcumuladorVendaComercial & TotaisDevolucao) {
  const quantidadeLiquidaReal = item.quantidadeVendida - item.quantidadeDevolvida;
  const demandaLiquida = calcularDemandaLiquida(item.quantidadeVendida, item.quantidadeDevolvida);
  const valorVendaLiquida = item.valorVendido - item.valorDevolvido;
  const custoAquisicaoMedio = item.quantidadeComCustoAquisicao > 0 ? item.totalCustoAquisicao / item.quantidadeComCustoAquisicao : null;
  const custoReposicaoMedio = item.quantidadeComCustoReposicao > 0 ? item.totalCustoReposicao / item.quantidadeComCustoReposicao : null;
  const custoTotalMercadorias = custoReposicaoMedio === null ? null : custoReposicaoMedio * quantidadeLiquidaReal;
  return {
    quantidadeLiquidaReal, demandaLiquida, valorVendaLiquida,
    taxaDevolucao: calcularPercentual(item.quantidadeDevolvida, item.quantidadeVendida),
    taxaDevolucaoValor: calcularPercentual(item.valorDevolvido, item.valorVendido),
    custoAquisicaoMedio, custoReposicaoMedio, custoTotalMercadorias,
    margemBrutaPercentual: custoTotalMercadorias !== null && valorVendaLiquida > 0
      ? ((valorVendaLiquida - custoTotalMercadorias) / valorVendaLiquida) * 100 : null,
  };
}
