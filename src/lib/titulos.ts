/**
 * Títulos financeiros (contas a pagar e a receber) da API de exportação do Syspro.
 *
 * Campos reais confirmados na rota `titulo/pagar` (12):
 * empresa_codigo, empresa_razao, fornecedor_nome, titulo_numero, titulo_dt_emissao,
 * titulo_dt_vencimento, titulo_dt_baixa, titulo_valor, titulo_acrescimo,
 * titulo_desconto, titulo_vlr_pago, titulo_forma_pagto.
 *
 * A rota `titulo/receber` retorna os títulos a receber do Syspro.
 * Campos confirmados (12): empresa_codigo, empresa_razao, cliente_nome,
 * titulo_numero, titulo_dt_emissao, titulo_dt_vencimento, titulo_dt_baixa,
 * titulo_valor, titulo_acrescimo, titulo_desconto, titulo_vlr_pago,
 * titulo_forma_pagto. O participante é `cliente_nome` (análogo a `fornecedor_nome`). o normalizador é
 * tolerante ao nome do participante para funcionar quando liberarem.
 */

export type CategoriaTitulo = "pagar" | "receber";

export type SituacaoTitulo = "baixado" | "aberto" | "vencido";

export interface TituloNormalizado {
  empresaCodigo: string;
  empresaNome: string;
  participante: string;
  numero: string;
  emissao: string | null;
  vencimento: string | null;
  baixa: string | null;
  valor: number;
  acrescimo: number;
  desconto: number;
  valorPago: number;
  saldo: number;
  formaPagto: string | null;
  situacao: SituacaoTitulo;
  /** Dias corridos desde o vencimento (positivo = atrasado). */
  diasAtraso: number;
}

function texto(valor: unknown): string {
  return String(valor ?? "").trim();
}

function numero(valor: unknown): number {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const bruto = texto(valor);
  if (!bruto) return 0;
  // A API pode devolver 1234.56, 1.234,56 ou 1234,56.
  // Não remover o ponto de 1234.56: ele representa casas decimais.
  const limpo = bruto.replace(/\s/g, "");
  const ultimaVirgula = limpo.lastIndexOf(",");
  const ultimoPonto = limpo.lastIndexOf(".");
  const normalizado = ultimaVirgula > ultimoPonto
    ? limpo.replace(/\./g, "").replace(",", ".")
    : ultimaVirgula >= 0
      ? limpo.replace(/,/g, "")
      : limpo;
  const convertido = Number(normalizado);
  return Number.isFinite(convertido) ? convertido : 0;
}

function dataIso(valor: unknown): string | null {
  const bruto = texto(valor);
  if (!bruto) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(bruto);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(bruto);
  const ano = Number(match?.[1] ?? br?.[3]);
  const mes = Number(match?.[2] ?? br?.[2]);
  const dia = Number(match?.[3] ?? br?.[1]);
  if (!Number.isInteger(ano) || !Number.isInteger(mes) || !Number.isInteger(dia)) return null;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return `${String(ano).padStart(4,"0")}-${String(mes).padStart(2,"0")}-${String(dia).padStart(2,"0")}`;
}

function participante(registro: Record<string, unknown>): string {
  const candidatos = [
    "fornecedor_nome",
    "cliente_nome",
    "sacado_nome",
    "participante_nome",
    "nome_participante",
  ];
  for (const chave of candidatos) {
    const valor = texto(registro[chave]);
    if (valor) return valor;
  }
  // Fallback: qualquer chave terminada em _nome que não seja a razão social.
  for (const [chave, valor] of Object.entries(registro)) {
    if (chave.endsWith("_nome") && chave !== "empresa_nome" && texto(valor)) return texto(valor);
  }
  return "—";
}

/** Data civil financeira no fuso operacional, sem depender do formato de locale. */
export function diaCivilFinanceiro(referencia = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(referencia);
  const obter = (tipo: "year" | "month" | "day") =>
    String(partes.find(parte => parte.type === tipo)?.value ?? "").padStart(tipo === "year" ? 4 : 2, "0");
  return `${obter("year")}-${obter("month")}-${obter("day")}`;
}

function diferencaEmDias(vencimento: string | null, referencia: Date): number {
  if (!vencimento) return 0;
  const alvo = Date.parse(`${vencimento}T00:00:00Z`);
  if (Number.isNaN(alvo)) return 0;
  const base = Date.parse(`${diaCivilFinanceiro(referencia)}T00:00:00Z`);
  return Math.round((base - alvo) / 86_400_000);
}

export function normalizarTitulo(bruto: unknown, referencia = new Date()): TituloNormalizado {
  if (!bruto || typeof bruto !== "object") throw new Error("Resposta de títulos inválida.");
  const registro = bruto as Record<string, unknown>;

  const valor = numero(registro.titulo_valor ?? registro.valor);
  const acrescimo = numero(registro.titulo_acrescimo ?? registro.juros_multa);
  const desconto = numero(registro.titulo_desconto ?? registro.desconto);
  // valor_total não é comprovante de baixa: nunca utilizá-lo como fallback de pagamento.
  const valorPago = numero(registro.titulo_vlr_pago ?? registro.valor_pago);
  const baixa = dataIso(registro.titulo_dt_baixa ?? registro.data_pagamento);
  const vencimento = dataIso(registro.titulo_dt_vencimento ?? registro.data_vencimento);
  const diasAtraso = diferencaEmDias(vencimento, referencia);

  const situacao: SituacaoTitulo = baixa ? "baixado" : diasAtraso > 0 ? "vencido" : "aberto";
  const totalDevido = valor + acrescimo - desconto;
  const saldo = baixa ? 0 : Math.max(0, totalDevido - valorPago);

  return {
    empresaCodigo: texto(registro.empresa_codigo),
    empresaNome: texto(registro.empresa_razao ?? registro.empresa_nome),
    participante: participante(registro),
    numero: texto(registro.titulo_numero ?? registro.numero_documento),
    emissao: dataIso(registro.titulo_dt_emissao ?? registro.data_emissao),
    vencimento,
    baixa,
    valor,
    acrescimo,
    desconto,
    valorPago,
    saldo,
    formaPagto: texto(registro.titulo_forma_pagto ?? registro.forma_pagto_liquidacao) || null,
    situacao,
    diasAtraso: situacao === "baixado" ? 0 : Math.max(0, diasAtraso),
  };
}

/** Rótulo operacional da linha: não deduz quitação de um número de documento. */
export function rotuloTituloFinanceiro(titulo: TituloNormalizado, hoje = diaCivilFinanceiro()): string {
  if (titulo.situacao === "baixado") return "Baixa registrada";
  if (titulo.saldo <= 0) return "Saldo zero sem baixa";
  const prazo = !titulo.vencimento ? "Sem vencimento"
    : titulo.situacao === "vencido" ? `Vencido (${titulo.diasAtraso}d)`
      : titulo.vencimento === hoje ? "Vence hoje" : "A vencer";
  return titulo.valorPago > 0 ? `Parcial informado · ${prazo}` : prazo;
}

/** Totais das linhas filtradas: não são uma consolidação de obrigações únicas. */
export function totaisRecorteTitulos(titulos: readonly TituloNormalizado[]) {
  return titulos.reduce((total, titulo) => ({
    valor: total.valor + titulo.valor,
    baixado: total.baixado + titulo.valorPago,
    saldo: total.saldo + titulo.saldo,
  }), { valor: 0, baixado: 0, saldo: 0 });
}

export interface ResumoTitulos {
  quantidade: number;
  valorTotal: number;
  valorPago: number;
  emAberto: number;
  vencido: number;
  aVencer: number;
  /** Saldo sem vencimento não deve ser contado como previsão de vencimento. */
  semVencimento: number;
  quantidadeSemVencimento: number;
  quantidadeVencidos: number;
  participantes: number;
  /** Dias médios de atraso dos títulos vencidos. */
  atrasoMedioDias: number;
  proximoVencimento: string | null;
}

export function resumirTitulos(titulos: TituloNormalizado[]): ResumoTitulos {
  let valorTotal = 0;
  let valorPago = 0;
  let emAberto = 0;
  let vencido = 0;
  let aVencer = 0;
  let semVencimento = 0;
  let quantidadeSemVencimento = 0;
  let quantidadeVencidos = 0;
  let somaAtraso = 0;
  const participantes = new Set<string>();
  let proximoVencimento: string | null = null;

  for (const titulo of titulos) {
    valorTotal += titulo.valor;
    valorPago += titulo.valorPago;
    participantes.add(titulo.participante);
    if (titulo.situacao === "baixado") continue;
    emAberto += titulo.saldo;
    if (titulo.saldo <= 0) continue;
    if (!titulo.vencimento) {
      semVencimento += titulo.saldo;
      quantidadeSemVencimento++;
    } else if (titulo.situacao === "vencido") {
      vencido += titulo.saldo;
      quantidadeVencidos += 1;
      somaAtraso += titulo.diasAtraso * titulo.saldo;
    } else {
      aVencer += titulo.saldo;
      if (titulo.vencimento && (!proximoVencimento || titulo.vencimento < proximoVencimento)) {
        proximoVencimento = titulo.vencimento;
      }
    }
  }

  return {
    quantidade: titulos.length,
    valorTotal,
    valorPago,
    emAberto,
    vencido,
    aVencer,
    semVencimento,
    quantidadeSemVencimento,
    quantidadeVencidos,
    participantes: participantes.size,
    atrasoMedioDias: vencido > 0 ? somaAtraso / vencido : 0,
    proximoVencimento,
  };
}

/** Critérios únicos de aging, projeção e filtros da tabela financeira. */
export type PrazoTitulo = "todos" | "vencidos" | "hoje" | "7dias" | "30dias" | "sem-data" | "saldo-zero" | "parcial";

export function adicionarDiasFinanceiros(hojeIso: string, dias: number): string {
  const data = Date.parse(`${hojeIso}T12:00:00Z`);
  if (!Number.isFinite(data) || !Number.isInteger(dias)) throw new Error("Data ou prazo inválido.");
  return new Date(data + dias * 86_400_000).toISOString().slice(0, 10);
}

export function tituloEmFaixaAging(titulo: TituloNormalizado, faixa: string): boolean {
  if (titulo.situacao === "baixado" || titulo.saldo <= 0) return false;
  if (!titulo.vencimento) return faixa === "Sem vencimento";
  if (titulo.situacao === "aberto") return faixa === "A vencer";
  if (titulo.situacao !== "vencido") return false;
  const dias = titulo.diasAtraso;
  switch (faixa) {
    case "0 a 30 dias": return dias <= 30;
    case "31 a 60 dias": return dias > 30 && dias <= 60;
    case "61 a 90 dias": return dias > 60 && dias <= 90;
    case "acima de 90": return dias > 90;
    default: return false;
  }
}

/** Usar apenas em registros abertos da consulta por emissão. */
export function tituloNoPrazo(titulo: TituloNormalizado, prazo: PrazoTitulo, hojeIso: string): boolean {
  if (prazo === "todos") return true;
  if (titulo.situacao === "baixado") return false;
  if (prazo === "saldo-zero") return titulo.saldo <= 0;
  if (titulo.saldo <= 0) return false;
  if (prazo === "parcial") return titulo.valorPago > 0;
  if (prazo === "sem-data") return titulo.vencimento === null;
  if (prazo === "vencidos") return titulo.situacao === "vencido";
  if (!titulo.vencimento) return false;
  if (prazo === "hoje") return titulo.vencimento === hojeIso;
  const dias = prazo === "7dias" ? 6 : 29;
  return titulo.vencimento >= hojeIso && titulo.vencimento <= adicionarDiasFinanceiros(hojeIso, dias);
}

export function projetarSaldoVencimentos(titulos: readonly TituloNormalizado[], hojeIso: string, dias: 7 | 30): { valor: number; quantidade: number } {
  const limite = adicionarDiasFinanceiros(hojeIso, dias - 1);
  return titulos.reduce((total, titulo) => {
    if (titulo.situacao === "baixado" || titulo.saldo <= 0 || !titulo.vencimento ||
        titulo.vencimento < hojeIso || titulo.vencimento > limite) return total;
    return { valor: total.valor + titulo.saldo, quantidade: total.quantidade + 1 };
  }, { valor: 0, quantidade: 0 });
}

export interface FaixaAging {
  rotulo: string;
  valor: number;
  quantidade: number;
}

/** Distribui o saldo em aberto por faixa de atraso (o corte que o financeiro usa). */
export function faixasAging(titulos: TituloNormalizado[]): FaixaAging[] {
  const faixas: FaixaAging[] = [
    { rotulo: "A vencer", valor: 0, quantidade: 0 },
    { rotulo: "0 a 30 dias", valor: 0, quantidade: 0 },
    { rotulo: "31 a 60 dias", valor: 0, quantidade: 0 },
    { rotulo: "61 a 90 dias", valor: 0, quantidade: 0 },
    { rotulo: "acima de 90", valor: 0, quantidade: 0 },
    { rotulo: "Sem vencimento", valor: 0, quantidade: 0 },
  ];
  for (const titulo of titulos) {
    if (titulo.situacao === "baixado" || titulo.saldo <= 0) continue;
    const indice = faixas.findIndex(faixa => tituloEmFaixaAging(titulo, faixa.rotulo));
    if (indice < 0) continue;
    faixas[indice].valor += titulo.saldo;
    faixas[indice].quantidade += 1;
  }
  return faixas;
}
