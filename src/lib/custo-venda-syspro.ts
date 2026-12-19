/** Custos unitários da rota de vendas Syspro: nenhuma conversão é inferida pelo preço. */
export type TipoCustoVenda = "aquisicao" | "reposicao";
export interface LinhaCustoVenda {
  produto_qtde?: number | string | null;
  produto_vlr_custo_aquisicao?: number | string | null;
  produto_vlr_custo_reposicao?: number | string | null;
}
function numeroOpcional(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined || String(valor).trim() === "") return null;
  const texto = String(valor).trim().replace(/\s/g, "");
  // Respeita o último separador decimal para valores PT-BR ou en-US,
  // sem inferir unidade, embalagem, quantidade ou custo pelo preço.
  const ultimaVirgula = texto.lastIndexOf(",");
  const ultimoPonto = texto.lastIndexOf(".");
  const normalizado = ultimaVirgula > ultimoPonto
    ? texto.replace(/\./g, "").replace(",", ".")
    : ultimaVirgula >= 0 ? texto.replace(/,/g, "") : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}
/** Leitura do custo unitário observado, compartilhada com a margem e o CMV.
 * Um valor unitário não positivo pode ser observado, mas não é CMV válido.
 */
export function custoUnitarioLinhaSyspro(linha: LinhaCustoVenda, tipo: TipoCustoVenda): number | null {
  const campo = tipo === "reposicao" ? linha.produto_vlr_custo_reposicao : linha.produto_vlr_custo_aquisicao;
  return numeroOpcional(campo);
}
/** Mantém aquisição e reposição independentes, sem fallback ou corte por margem.
 * Não pressupõe fator de embalagem: para custos em outra unidade é necessário
 * contrato explícito da API, não inferência pelo preço de venda.
 */
export function custoTotalLinhaSyspro(linha: LinhaCustoVenda, tipo: TipoCustoVenda): number | null {
  const custo = custoUnitarioLinhaSyspro(linha, tipo);
  const quantidade = numeroOpcional(linha.produto_qtde);
  if (custo === null || custo <= 0 || quantidade === null || quantidade <= 0) return null;
  const total = custo * quantidade;
  return Number.isFinite(total) ? total : null;
}
