import type { VendaProduto } from "@/lib/syspro-api";
import {
  custoDaVenda,
  fatorDaUnidade,
  type FatorEmbalagem,
} from "@/lib/unidades";

export type ClasseCurvaABC = "A" | "B" | "C";

export interface VariacaoMetrica {
  atual: number;
  anterior: number;
  diferenca: number;
  percentual: number;
  texto: string;
  positivo: boolean;
  neutro: boolean;
  semBase: boolean;
}

export function paraNumero(valor: number | string | null | undefined): number {
  if (valor == null || valor === "") return 0;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const texto = String(valor).trim().replace(/\s/g, "");
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : 0;
}

export function valorBrutoItem(venda: VendaProduto): number {
  const total = paraNumero(venda.produto_vlr_total_item);
  if (total !== 0) return total;
  return paraNumero(venda.produto_vlr_item) * paraNumero(venda.produto_qtde);
}

/**
 * Valor comercial do item = bruto − descontos + frete + seguro + outros.
 *
 * É a conta que o cliente reconhece na nota. Difere do `total_liquido`
 * informado pelo Syspro, que é líquido **após tributos/retenções** e por isso
 * não fecha com essa aritmética (na Casa do Produtor varia de −33% a +60%).
 */
export function valorComercialItem(venda: VendaProduto): number {
  return (
    valorBrutoItem(venda)
    - paraNumero(venda.produto_vlr_desconto)
    + paraNumero(venda.produto_vlr_frete)
    + paraNumero(venda.produto_vlr_seguro)
    + paraNumero(venda.produto_vlr_outros)
  );
}

/** Valor líquido informado pelo Syspro (após tributos); cai para o comercial. */
export function valorLiquidoItem(venda: VendaProduto): number {
  const informado = valorNumericoOpcional(venda.produto_vlr_total_liquido);
  if (informado !== null) return informado;
  return valorComercialItem(venda);
}

export function valorNumericoOpcional(
  valor: number | string | null | undefined,
): number | null {
  if (valor === undefined || valor === null || String(valor).trim() === "") return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const texto = valor.trim().replace(/\s/g, "");
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

export interface MargemItem {
  receita: number;
  custoUnitario: number | null;
  custoTotal: number | null;
  lucro: number | null;
  margemPercentual: number | null;
  /**
   * true quando o custo informado parece estar em outra unidade (custo por
   * embalagem × quantidade em KG/MT/LT). Nesses casos o custo é descartado
   * para não inflar custo e inverter a margem.
   */
  custoInconsistente?: boolean;
}

/**
 * Calcula a margem convertendo o custo para a unidade de venda.
 *
 * `fator` pode vir do conjunto (âncora por produto); quando ausente, usa só o
 * que a própria linha informa (rótulo da unidade ou unidade universal).
 */
export function calcularMargemItem(
  venda: VendaProduto,
  fatorExterno?: number | null,
): MargemItem {
  const receita = valorLiquidoItem(venda);
  const quantidade = paraNumero(venda.produto_qtde);
  const custoUnitario = valorNumericoOpcional(venda.produto_vlr_custo_reposicao);
  if (custoUnitario === null) {
    return { receita, custoUnitario: null, custoTotal: null, lucro: null, margemPercentual: null };
  }

  const unidade: FatorEmbalagem =
    fatorExterno === undefined
      ? fatorDaUnidade(venda)
      : { fator: fatorExterno, origem: "ancora", custoEm: "unidade" };
  const custoTotal = custoDaVenda(venda, unidade.fator, unidade.custoEm);

  if (custoTotal === null) {
    return {
      receita,
      custoUnitario,
      custoTotal: null,
      lucro: null,
      margemPercentual: null,
      custoInconsistente: true,
    };
  }

  const lucro = receita - custoTotal;
  return {
    receita,
    custoUnitario,
    custoTotal,
    lucro,
    margemPercentual: receita !== 0 ? (lucro / receita) * 100 : null,
  };
}

export function calcularPercentual(parte: number, total: number): number {
  return total > 0 ? (parte / total) * 100 : 0;
}

export function normalizarCodigoProduto(
  codigo: string | number | null | undefined,
  fallback = "SEM-COD",
): string {
  return String(codigo ?? "").trim().toUpperCase() || fallback;
}

export function normalizarDescricaoProduto(descricao: string | null | undefined): string {
  return String(descricao ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

export function classificarCurvaABC(percentualAcumuladoAnterior: number): ClasseCurvaABC {
  if (percentualAcumuladoAnterior < 80) return "A";
  if (percentualAcumuladoAnterior < 95) return "B";
  return "C";
}

export function calcularVariacao(atual: number, anterior: number): VariacaoMetrica {
  const diferenca = atual - anterior;
  if (anterior === 0) {
    const semMovimento = atual === 0;
    return {
      atual,
      anterior,
      diferenca,
      percentual: 0,
      texto: semMovimento ? "Sem movimento" : "Novo",
      positivo: true,
      neutro: semMovimento,
      semBase: true,
    };
  }

  const percentual = (diferenca / Math.abs(anterior)) * 100;
  const sinal = percentual > 0 ? "+" : "";
  return {
    atual,
    anterior,
    diferenca,
    percentual,
    texto: `${sinal}${percentual.toFixed(1).replace(".", ",")}%`,
    positivo: percentual >= 0,
    neutro: Math.abs(percentual) < 0.01,
    semBase: false,
  };
}

export function calcularDiasInclusivos(inicial: string, final: string): number {
  const inicio = Date.parse(`${inicial.slice(0, 10)}T00:00:00Z`);
  const fim = Date.parse(`${final.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) return 0;
  return Math.floor((fim - inicio) / 86_400_000) + 1;
}

export function calcularDemandaLiquida(vendida: number, devolvida: number): number {
  return Math.max(0, vendida - devolvida);
}

export function calcularCoberturaEstoque(
  estoqueAtual: number | null,
  demandaLiquida: number,
  diasPeriodo: number,
): number | null {
  if (estoqueAtual === null || demandaLiquida <= 0 || diasPeriodo <= 0) return null;
  const mediaDiaria = demandaLiquida / diasPeriodo;
  return Math.max(0, estoqueAtual) / mediaDiaria;
}
