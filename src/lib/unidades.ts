/**
 * Conversão de custo entre a unidade de compra e a unidade de venda.
 *
 * O Syspro entrega `produto_un` (unidade da venda) e
 * `produto_vlr_custo_reposicao`/`produto_vlr_custo_aquisicao` na unidade de
 * **compra** do produto. Enquanto a API não expuser o fator de embalagem,
 * derivamos o fator em quatro degraus, do mais seguro ao último recurso:
 *
 *   1. rótulo com fator explícito .......... SC40 = 40, CX20 = 20, GR005 = 0,005
 *   2. unidade que é sua própria base ...... UNID, UND, KG, LT, MT, PAR, PC, TON…
 *      (KG só entra aqui quando o custo é coerente com o preço — ver guarda 3×)
 *   3. âncora de produto ................... unidade irmã com custo coerente
 *      (ex.: produto vendido em SC40 e KG → custo_kg = custo_saco ÷ 40)
 *   4. nenhum .............................. custo descartado e linha marcada
 *
 * Cada cliente do Syspro cria unidades do jeito dele, então nada aqui é
 * assumido como universal: o que não se encaixa fica de fora, com sinalização.
 */

/** Fatores que são convenção universal (sempre valem). */
const FATOR_UNIVERSAL: Record<string, number> = {
  UNID: 1,
  UND: 1,
  UND01: 1,
  UN: 1,
  UNI: 1,
  UNIDADE: 1,
  KG: 1,
  KKG: 1000,
  KILOO: 1,
  KM: 1000,
  MT: 1,
  MTTT: 1,
  LT: 1,
  LTTT: 1,
  L: 1,
  PAR: 1,
  PC: 1,
  G: 1,
};

/** Rótulo de embalagem: SC40, CX20, GL20, GR005, RL50, 45LT, SC05… */
const ROTULO_EMBALAGEM = /^(SC|CX|GR|GL|RL|PC|FD|BD|PT)(\d+)$/;
/** Rótulo "quantidade + unidade" (45LT, 20KG, 5LT) — a quantidade é o fator. */
const ROTULO_QUANTIDADE = /^(\d+)(LT|L|KG|G|MT|M)$/;

/** Custo acima deste múltiplo do preço indica unidade incompatível. */
export const LIMITE_CUSTO_SOBRE_PRECO = 3;

export type OrigemFator =
  | "rotulo"
  | "universal"
  | "ancora"
  | "desconhecido";

export interface FatorEmbalagem {
  /** Unidades de venda contidas em 1 unidade de compra. */
  fator: number | null;
  origem: OrigemFator;
  /**
   * Como interpretar o custo unitário informado pela API:
   * - "unidade"  → já está na unidade de venda (rótulo SC40, UNID, SC…)
   * - "embalagem" → é o preço da embalagem inteira (rótulos 45LT/20KG)
   */
  custoEm: "unidade" | "embalagem";
}

export interface VendaParaFator {
  produto_un?: string | null;
  produto_qtde?: number | string;
  produto_vlr_item?: number | string;
  produto_vlr_total_item?: number | string;
  produto_vlr_custo_reposicao?: number | string;
  produto_codigo_auxiliar?: string | null;
  produto_id?: string | null;
}

function numero(valor: unknown): number {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  if (typeof valor === "string") {
    const texto = valor.trim().replace(/\s/g, "");
    const convertido = Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
    return Number.isFinite(convertido) ? convertido : 0;
  }
  return 0;
}

export function normalizarUnidade(unidade: string | null | undefined): string {
  return String(unidade ?? "").trim().toUpperCase();
}

/**
 * Rótulo de embalagem (SC40) indica **quantas unidades de venda** há na
 * embalagem — é o divisor da quantidade, não um multiplicador do custo.
 * Por isso o mesmo custo unitário vale 1:1 e o que se converte é a
 * quantidade vendida. Rótulos "quantidade + unidade" (45LT) são volume da
 * embalagem: aí o custo da embalagem precisa ser dividido.
 */
/** Fator que o próprio rótulo informa (etapa 1). */
export function fatorDoRotulo(unidade: string): number | null {
  const rotulo = ROTULO_EMBALAGEM.exec(unidade);
  if (rotulo) {
    const valor = Number(rotulo[2]);
    if (valor > 0) return valor;
  }
  const quantidade = ROTULO_QUANTIDADE.exec(unidade);
  if (quantidade) {
    const valor = Number(quantidade[1]);
    if (valor > 0) return valor;
  }
  return null;
}

/** Unidade que já é a base de contagem (etapa 2). */
export function fatorUniversal(unidade: string): number | null {
  return Object.prototype.hasOwnProperty.call(FATOR_UNIVERSAL, unidade)
    ? FATOR_UNIVERSAL[unidade]
    : null;
}

function precoUnitario(venda: VendaParaFator): number {
  const quantidade = numero(venda.produto_qtde);
  if (quantidade <= 0) return 0;
  const bruto =
    numero(venda.produto_vlr_total_item) || numero(venda.produto_vlr_item) * quantidade;
  return bruto / quantidade;
}

function custoUnitario(venda: VendaParaFator): number {
  return numero(venda.produto_vlr_custo_reposicao);
}

/** Custo e preço estão na mesma ordem de grandeza (sem inflar a margem)? */
export function custoCoerenteComPreco(venda: VendaParaFator): boolean {
  const preco = precoUnitario(venda);
  const custo = custoUnitario(venda);
  if (preco <= 0 || custo <= 0) return false;
  return custo <= preco * LIMITE_CUSTO_SOBRE_PRECO;
}

/**
 * Fator da linha, considerando só o que a própria linha informa (etapas 1 e 2).
 * A etapa 3 (âncora) depende do conjunto — use `fatoresPorProduto`.
 */
export function fatorDaUnidade(venda: VendaParaFator): FatorEmbalagem {
  const unidade = normalizarUnidade(venda.produto_un);
  if (!unidade) return { fator: null, origem: "desconhecido", custoEm: "unidade" };

  // Rótulo de embalagem (SC40): a quantidade já vem na unidade de venda e o
  // custo unitário já é por unidade — nada a converter.
  if (ROTULO_EMBALAGEM.test(unidade)) {
    return { fator: 1, origem: "rotulo", custoEm: "unidade" };
  }
  // Rótulo de volume (45LT, 20KG): o custo é da embalagem inteira.
  const volume = ROTULO_QUANTIDADE.exec(unidade);
  if (volume && Number(volume[1]) > 0) {
    return { fator: Number(volume[1]), origem: "rotulo", custoEm: "embalagem" };
  }

  const universal = fatorUniversal(unidade);
  if (universal !== null) {
    // KG/MT/LT só valem como base se o custo não estiver em outra unidade.
    if (universal === 1 && !custoCoerenteComPreco(venda)) {
      return { fator: null, origem: "desconhecido", custoEm: "unidade" };
    }
    return { fator: universal, origem: "universal", custoEm: "unidade" };
  }

  return { fator: null, origem: "desconhecido", custoEm: "unidade" };
}

/**
 * Ancora o fator pelo produto: se a linha não tem fator próprio, procura uma
 * unidade irmã do mesmo produto cujo custo seja coerente com o preço e usa o
 * fator dela. Só vale quando a razão custo/preço casa com a média de mercado
 * assumida (0,40–0,95), evitando propagar um fator errado.
 */
export function fatorPorAncora(
  venda: VendaParaFator,
  fatorIrmao: number,
): FatorEmbalagem {
  const preco = precoUnitario(venda);
  const custo = custoUnitario(venda);
  if (preco <= 0 || custo <= 0 || fatorIrmao <= 0) {
    return { fator: null, origem: "desconhecido", custoEm: "unidade" };
  }
  const razao = custo / fatorIrmao / preco;
  if (razao < 0.4 || razao > 0.95) {
    return { fator: null, origem: "desconhecido", custoEm: "unidade" };
  }
  return { fator: fatorIrmao, origem: "ancora", custoEm: "embalagem" };
}

/** Custo total da linha já convertido para a unidade de venda. */
export function custoDaVenda(
  venda: VendaParaFator,
  fator: number | null,
  custoEm: "unidade" | "embalagem" = "unidade",
): number | null {
  const custo = custoUnitario(venda);
  const quantidade = numero(venda.produto_qtde);
  if (custo <= 0 || quantidade <= 0 || fator === null || fator <= 0) return null;

  const total =
    custoEm === "unidade"
      ? custo * quantidade // custo por unidade de venda
      : custo * (quantidade / fator); // custo da embalagem inteira

  // Guarda final: nenhuma venda sadia tem custo acima de 3× o valor bruto do
  // item. Quando passa, o custo informado está em outra unidade (ex.: KG/KKG
  // com preço por kg e custo por saco) e é descartado.
  const bruto = numero(venda.produto_vlr_total_item) || numero(venda.produto_vlr_item) * quantidade;
  if (bruto > 0 && total > bruto * LIMITE_CUSTO_SOBRE_PRECO) return null;
  return total;
}

export interface ResolvedorUnidades {
  /** Fator aplicado à venda (próprio, universal ou âncora do produto). */
  fator: (venda: VendaParaFator) => FatorEmbalagem;
}

function chaveProduto(venda: VendaParaFator): string {
  return String(venda.produto_id ?? venda.produto_codigo_auxiliar ?? "").trim();
}

/**
 * Monta o resolvedor de um conjunto de vendas: primeiro descobre, por produto,
 * qual unidade tem custo coerente com o preço (a "âncora"); depois responde o
 * fator de cada linha — próprio, universal ou herdado da âncora.
 */
export function resolverUnidades(vendas: VendaParaFator[]): ResolvedorUnidades {
  const ancoras = new Map<string, number>();
  const candidatos = new Map<string, { fator: number; linhas: number }[]>();

  for (const venda of vendas) {
    const unidade = fatorDaUnidade(venda);
    if (unidade.fator === null || unidade.origem !== "rotulo") continue;
    if (!custoCoerenteComPreco(venda)) continue;
    const chave = chaveProduto(venda);
    if (!chave) continue;
    const lista = candidatos.get(chave) ?? [];
    const existente = lista.find((item) => item.fator === unidade.fator);
    if (existente) existente.linhas += 1;
    else lista.push({ fator: unidade.fator, linhas: 1 });
    candidatos.set(chave, lista);
  }

  for (const [chave, lista] of candidatos) {
    lista.sort((a, b) => b.linhas - a.linhas);
    ancoras.set(chave, lista[0].fator);
  }

  const cache = new Map<string, FatorEmbalagem>();

  return {
    fator(venda) {
      const unidade = normalizarUnidade(venda.produto_un);
      const chave = `${chaveProduto(venda)}|${unidade}`;
      const cacheado = cache.get(chave);
      if (cacheado) return cacheado;

      const proprio = fatorDaUnidade(venda);
      const ancora = ancoras.get(chaveProduto(venda));
      const resultado: FatorEmbalagem =
        proprio.fator !== null
          ? proprio
          : ancora && ancora !== 1
            ? fatorPorAncora(venda, ancora)
            : proprio;

      cache.set(chave, resultado);
      return resultado;
    },
  };
}
