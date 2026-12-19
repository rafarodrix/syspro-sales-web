import { numeroOpcionalSyspro } from "./numero-syspro";

/** Custos unitários da rota de vendas Syspro: nenhuma conversão é inferida pelo preço. */
export type TipoCustoVenda = "aquisicao" | "reposicao";
export interface LinhaCustoVenda {
  produto_qtde?: number | string | null;
  produto_vlr_custo_aquisicao?: number | string | null;
  produto_vlr_custo_reposicao?: number | string | null;
}
/** Leitura do custo unitário observado, compartilhada com a margem e o CMV.
 * Um valor unitário não positivo pode ser observado, mas não é CMV válido.
 */
export function custoUnitarioLinhaSyspro(linha: LinhaCustoVenda, tipo: TipoCustoVenda): number | null {
  const campo = tipo === "reposicao" ? linha.produto_vlr_custo_reposicao : linha.produto_vlr_custo_aquisicao;
  return numeroOpcionalSyspro(campo);
}
/** Mantém aquisição e reposição independentes, sem fallback ou corte por margem.
 * Não pressupõe fator de embalagem: para custos em outra unidade é necessário
 * contrato explícito da API, não inferência pelo preço de venda.
 */
export function custoTotalLinhaSyspro(linha: LinhaCustoVenda, tipo: TipoCustoVenda): number | null {
  const custo = custoUnitarioLinhaSyspro(linha, tipo);
  const quantidade = numeroOpcionalSyspro(linha.produto_qtde);
  if (custo === null || custo <= 0 || quantidade === null || quantidade <= 0) return null;
  const total = custo * quantidade;
  return Number.isFinite(total) ? total : null;
}
