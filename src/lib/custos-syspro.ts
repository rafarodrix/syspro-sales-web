import type { ItemRelatorioCompras } from "./relatorio-compras";

/** Regra gerencial do Syspro, não uma política contábil universal.
 * O custo deve vir do campo correspondente da API, nunca do outro custo.
 * Saldo negativo continua visível como ruptura, mas não representa capital negativo.
 */
export function valorizarSaldoSyspro(saldo: number | null, custo: number | null | undefined): number | null {
  if (saldo === null || !Number.isFinite(saldo) || custo == null || !Number.isFinite(custo) || custo <= 0) return null;
  const valor = Math.max(0, saldo) * custo;
  return Number.isFinite(valor) ? valor : null;
}

export function valorConhecido(valor: number | null | undefined): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

/** Consolida somente produtos com base de reposição válida. O custo médio
 * histórico de cada produto continua sendo uma estimativa, não custo contábil.
 * Cobertura da demanda mede produtos com estimativa (não linhas observadas).
 */
export function resumirCustosCompras(itens: readonly ItemRelatorioCompras[]) {
  let custoTotalMercadorias = 0, receitaLiquidaComCustoReposicao = 0, produtosComCMV = 0;
  let demandaTotal = 0, demandaComCusto = 0;
  let custoEstoqueAquisicao = 0, custoEstoqueReposicao = 0;
  let produtosValorizadosAquisicao = 0, produtosValorizadosReposicao = 0, produtosComSaldo = 0;
  for (const item of itens) {
    const demanda = Math.max(0, item.demandaLiquida);
    demandaTotal += demanda;
    if (valorConhecido(item.custoTotalMercadorias) && valorConhecido(item.valorVendaLiquida)) {
      produtosComCMV++;
      custoTotalMercadorias += item.custoTotalMercadorias;
      receitaLiquidaComCustoReposicao += item.valorVendaLiquida;
      demandaComCusto += demanda;
    }
    if (!valorConhecido(item.estoqueAtual)) continue;
    produtosComSaldo++;
    if (valorConhecido(item.custoEstoqueAquisicao) && item.custoEstoqueAquisicao >= 0) {
      custoEstoqueAquisicao += item.custoEstoqueAquisicao;
      produtosValorizadosAquisicao++;
    }
    if (valorConhecido(item.custoEstoqueReposicao) && item.custoEstoqueReposicao >= 0) {
      custoEstoqueReposicao += item.custoEstoqueReposicao;
      produtosValorizadosReposicao++;
    }
  }
  const margemBruta = receitaLiquidaComCustoReposicao - custoTotalMercadorias;
  return {
    custoTotalMercadorias, receitaLiquidaComCustoReposicao, produtosComCMV, margemBruta,
    margemBrutaPercentual: receitaLiquidaComCustoReposicao > 0 ? margemBruta / receitaLiquidaComCustoReposicao * 100 : 0,
    coberturaCusto: demandaTotal > 0 ? demandaComCusto / demandaTotal * 100 : 0,
    custoEstoqueAquisicao, custoEstoqueReposicao, produtosValorizadosAquisicao, produtosValorizadosReposicao, produtosComSaldo,
  };
}
