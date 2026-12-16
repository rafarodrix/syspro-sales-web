import { identidadeCliente, unidadeComercial } from "./report-commercial-identity";
import { prepararPesquisa } from "./global-search";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import { erroPeriodo, type Periodo } from "@/lib/periodo";
import {
  analiseClientes,
  isClienteConsumidorGenerico,
  valorItem,
} from "@/lib/vendas";

const DIA = 86_400_000;

export function normalizarNomeCliente(nome: string | null | undefined): string {
  return (
    nome?.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR") ||
    "CLIENTE NÃO IDENTIFICADO"
  );
}

/**
 * Chave estável para cruzar o mesmo cliente entre períodos quando a origem
 * traz pequenas diferenças de acento/pontuação no nome.
 *
 * Não tenta inferir abreviações nem remover palavras para reduzir o risco de
 * juntar clientes diferentes. ID de participante continua sendo a solução
 * ideal quando a API passar a disponibilizá-lo.
 */
export function chaveClienteFrequencia(
  nome: string | null | undefined,
): string {
  return normalizarNomeCliente(nome)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

export function normalizarClientes<T extends VendaProduto>(vendas: T[]): T[] {
  return vendas.map((venda) => ({
    ...venda,
    cliente_nome: normalizarNomeCliente(venda.cliente_nome),
  }));
}

/** Aceita a data civil ISO ou BR, sem conversão de fuso horário. */
export function dataCompraIso(valor: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(valor);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})(?:$|[ T])/.exec(valor);
  const data = iso
    ? `${iso[1]}-${iso[2]}-${iso[3]}`
    : br
      ? `${br[3]}-${br[2]}-${br[1]}`
      : null;
  return data && !erroPeriodo({ inicial: data, final: data }) ? data : null;
}

function diasPeriodo(periodo: Periodo): number {
  return (Date.parse(periodo.final) - Date.parse(periodo.inicial)) / DIA + 1;
}

export interface FrequenciaCliente {
  chave?: string;
  empresaNome?: string;
  nome: string;
  cidade: string;
  uf: string;
  classe: "A" | "B" | "C" | null;
  diasComCompra: number;
  porMes: number[];
  mesesComCompra: number;
  frequencia: number;
  intervaloMedio: number | null;
  ultimaCompra: string | null;
  diasSemCompra: number | null;
  faturamento: number;
  diasAnteriores: number | null;
  frequenciaAnterior30: number | null;
  frequenciaAtual30: number;
  variacaoFrequencia: number | null;
  faturamentoAnterior: number | null;
  variacaoFaturamento: number | null;
  recenciaRelativa: number | null;
  tendencia:
    | "acelerando"
    | "estavel"
    | "desacelerando"
    | "em-risco"
    | "entrada-periodo"
    | "inativo"
    | "sem-comparativo";
  prioridade: "alta" | "media" | "baixa";
  situacao: "ambos" | "so-atual" | "sem-compra" | "sem-comparativo";
}

export type SegmentoFrequencia =
  | "todos"
  | "regulares"
  | "unico-dia"
  | "sem-compra"
  | "em-risco"
  | "prioridade-alta";

export function filtrarFrequencia(
  itens: FrequenciaCliente[],
  busca: string,
  classe: string,
  segmento: SegmentoFrequencia,
): FrequenciaCliente[] {
  const corresponde = prepararPesquisa(busca);
  return itens.filter(
    (item) =>
      corresponde([{valor:item.nome},{valor:item.cidade},{valor:item.uf},{valor:item.empresaNome}]) &&
      (classe === "todas" || item.classe === classe) &&
      (segmento !== "regulares" ||
        item.mesesComCompra === item.porMes.length) &&
      (segmento !== "unico-dia" || item.diasComCompra === 1) &&
      (segmento !== "sem-compra" || item.situacao === "sem-compra") &&
      (segmento !== "em-risco" ||
        item.tendencia === "em-risco" ||
        item.tendencia === "inativo") &&
      (segmento !== "prioridade-alta" || item.prioridade === "alta"),
  );
}

export function analisarFrequenciaClientes(
  vendas: VendaProduto[],
  anteriores: VendaProduto[],
  periodo: Periodo,
  periodoAnterior: Periodo | null,
  comparacaoDisponivel: boolean,
) {
  if (erroPeriodo(periodo))
    throw new Error("Período inválido para análise de frequência.");
  const comparar =
    comparacaoDisponivel &&
    periodoAnterior !== null &&
    !erroPeriodo(periodoAnterior);
  const meses: string[] = [];
  const cursor = new Date(`${periodo.inicial.slice(0, 7)}-01T00:00:00Z`);
  while (cursor.toISOString().slice(0, 7) <= periodo.final.slice(0, 7)) {
    meses.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  const fim = new Date(`${periodo.final}T00:00:00Z`);
  const ultimoDiaMes = new Date(
    Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const mesesCompletos =
    periodo.inicial.endsWith("-01") && fim.getUTCDate() === ultimoDiaMes;
  const divisor = mesesCompletos ? meses.length : diasPeriodo(periodo) / 30;
  const atuais = normalizarClientes(vendas);
  const passadas = comparar ? normalizarClientes(anteriores) : [];
  const classes = new Map(
    analiseClientes(atuais).itens.map((item) => [
      item.chave ?? chaveClienteFrequencia(item.nome),
      item.classe,
    ]),
  );
  type Base = {
    empresaNome: string;
    nome: string;
    cidade: string;
    uf: string;
    datas: Set<string>;
    faturamento: number;
  };
  let registrosSemData = 0;
  let faturamentoNaoIdentificado = 0;
  function agrupar(lista: VendaProduto[], janela: Periodo, atual: boolean) {
    const mapa = new Map<string, Base>();
    for (const venda of lista) {
      if (isClienteConsumidorGenerico(venda.cliente_nome)) {
        if (atual) faturamentoNaoIdentificado += valorItem(venda);
        continue;
      }
      const data = dataCompraIso(venda.nf_dt_emissao);
      if (!data) registrosSemData++;
      if (data && (data < janela.inicial || data > janela.final)) continue;
      const chave = identidadeCliente(venda);
      const item = mapa.get(chave) ?? {
        nome: venda.cliente_nome,
        empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
        cidade: venda.cliente_cidade,
        uf: venda.cliente_uf,
        datas: new Set<string>(),
        faturamento: 0,
      };
      if (data) item.datas.add(data);
      item.faturamento += valorItem(venda);
      mapa.set(chave, item);
    }
    return mapa;
  }
  const atual = agrupar(atuais, periodo, true);
  const anterior = comparar
    ? agrupar(passadas, periodoAnterior!, false)
    : new Map<string, Base>();
  const diferenca = (a: number, b: number) =>
    b > 0 ? ((a - b) / b) * 100 : null;
  const classificarTendencia = ({
    situacao,
    variacaoFrequencia,
    recenciaRelativa,
  }: {
    situacao: FrequenciaCliente["situacao"];
    variacaoFrequencia: number | null;
    recenciaRelativa: number | null;
  }): FrequenciaCliente["tendencia"] => {
    if (situacao === "sem-comparativo") return "sem-comparativo";
    if (situacao === "so-atual") return "entrada-periodo";
    if (situacao === "sem-compra") return "inativo";
    if (variacaoFrequencia === null) return "sem-comparativo";
    if (
      (variacaoFrequencia !== null && variacaoFrequencia <= -30) &&
      (recenciaRelativa !== null && recenciaRelativa >= 1.5)
    ) {
      return "em-risco";
    }
    if (variacaoFrequencia !== null && variacaoFrequencia <= -20) {
      return "desacelerando";
    }
    if (variacaoFrequencia !== null && variacaoFrequencia >= 20) {
      return "acelerando";
    }
    return "estavel";
  };

  const classificarPrioridade = ({
    classe,
    tendencia,
    recenciaRelativa,
  }: {
    classe: FrequenciaCliente["classe"];
    tendencia: FrequenciaCliente["tendencia"];
    recenciaRelativa: number | null;
  }): FrequenciaCliente["prioridade"] => {
    if (
      classe === "A" &&
      (tendencia === "em-risco" || tendencia === "inativo")
    ) {
      return "alta";
    }
    if (
      (classe === "A" || classe === "B") &&
      recenciaRelativa !== null &&
      recenciaRelativa >= 2
    ) {
      return "alta";
    }
    if (
      tendencia === "desacelerando" ||
      tendencia === "em-risco" ||
      tendencia === "inativo" ||
      (recenciaRelativa !== null && recenciaRelativa >= 1.5)
    ) {
      return "media";
    }
    return "baixa";
  };
  const itens: FrequenciaCliente[] = [
    ...new Set([...atual.keys(), ...anterior.keys()]),
  ].map((chave) => {
    const a = atual.get(chave);
    const b = anterior.get(chave);
    const base = a ?? b!;
    const nome = a?.nome ?? b?.nome ?? base.nome;
    const datas = [...(a?.datas ?? [])].sort();
    const datasAnteriores = [...(b?.datas ?? [])].sort();
    const ultimaCompra = datas.at(-1) ?? datasAnteriores.at(-1) ?? null;
    const porMes = meses.map(
      (mes) => datas.filter((data) => data.startsWith(mes)).length,
    );
    const frequenciaAtual30 = (datas.length / diasPeriodo(periodo)) * 30;
    const frequenciaAnterior30 = comparar
      ? (datasAnteriores.length / diasPeriodo(periodoAnterior!)) * 30
      : null;
    const intervaloMedio =
      datas.length < 2
        ? null
        : (Date.parse(datas.at(-1)!) - Date.parse(datas[0])) /
          DIA /
          (datas.length - 1);
    const diasSemCompra = ultimaCompra
      ? (Date.parse(periodo.final) - Date.parse(ultimaCompra)) / DIA
      : null;
    const variacaoFrequencia =
      frequenciaAnterior30 === null
        ? null
        : diferenca(frequenciaAtual30, frequenciaAnterior30);
    const situacao: FrequenciaCliente["situacao"] = !comparar
      ? "sem-comparativo"
      : a && b
        ? "ambos"
        : a
          ? "so-atual"
          : "sem-compra";
    // Use a prior observed cadence when there are at least two prior purchase days.
    // Preserve intervaloMedio as the descriptive measure of the current window.
    const intervaloHabitual = datasAnteriores.length >= 2
      ? (Date.parse(datasAnteriores.at(-1)!) - Date.parse(datasAnteriores[0])) / DIA / (datasAnteriores.length - 1)
      : intervaloMedio;
    const recenciaRelativa =
      intervaloHabitual !== null && intervaloHabitual > 0 &&
      diasSemCompra !== null && diasSemCompra >= 0
        ? diasSemCompra / intervaloHabitual
        : null;
    const classe = classes.get(chave) ?? null;
    const tendencia = classificarTendencia({
      situacao,
      variacaoFrequencia,
      recenciaRelativa,
    });
    const prioridade = classificarPrioridade({
      classe,
      tendencia,
      recenciaRelativa,
    });
    return {
      chave,
      empresaNome: base.empresaNome,
      nome,
      cidade: base.cidade,
      uf: base.uf,
      classe,
      diasComCompra: datas.length,
      porMes,
      mesesComCompra: porMes.filter(Boolean).length,
      frequencia: datas.length / divisor,
      intervaloMedio,
      ultimaCompra,
      diasSemCompra,
      faturamento: a?.faturamento ?? 0,
      diasAnteriores: comparar ? datasAnteriores.length : null,
      frequenciaAnterior30,
      frequenciaAtual30,
      variacaoFrequencia,
      faturamentoAnterior: comparar ? (b?.faturamento ?? 0) : null,
      variacaoFaturamento: comparar
        ? diferenca(a?.faturamento ?? 0, b?.faturamento ?? 0)
        : null,
      recenciaRelativa,
      tendencia,
      prioridade,
      situacao,
    };
  });
  const frequencias = itens
    .filter((item) => item.diasComCompra > 0)
    .map((item) => item.frequencia)
    .sort((a, b) => a - b);
  const meio = Math.floor(frequencias.length / 2);
  return {
    itens,
    meses,
    mesesCompletos,
    comparar,
    registrosSemData,
    faturamentoNaoIdentificado,
    unidade: mesesCompletos ? "dias/mês" : "dias/30 dias",
    ativos: frequencias.length,
    media: frequencias.length
      ? frequencias.reduce((a, b) => a + b, 0) / frequencias.length
      : 0,
    mediana: frequencias.length
      ? (frequencias[meio] +
          frequencias[Math.floor((frequencias.length - 1) / 2)]) /
        2
      : 0,
  };
}

export type RelatorioFrequencia = ReturnType<typeof analisarFrequenciaClientes>;
