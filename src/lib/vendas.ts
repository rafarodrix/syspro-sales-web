import { identidadeDocumento, identidadeItem, identidadeCliente, identidadeVendedor, unidadeComercial } from "./report-commercial-identity";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import type { Periodo } from "@/lib/periodo";
import {
  calcularMargemItem,
  calcularPercentual,
  calcularVariacao,
  classificarCurvaABC,
  normalizarCodigoProduto,
  paraNumero,
  valorBrutoItem,
  valorLiquidoItem,
  type VariacaoMetrica,
} from "@/lib/metricas-negocio";
import { resolverUnidades, type VendaParaFator } from "@/lib/unidades";

export { calcularVariacao, paraNumero } from "@/lib/metricas-negocio";
export type { VariacaoMetrica } from "@/lib/metricas-negocio";

export interface IndicadoresRentabilidade {
  custoReposicao: number;
  lucroBruto: number;
  margemBruta: number;
  faturamentoComCusto: number;
  coberturaCusto: number;
}

export interface VendaAgrupada {
  id: string;
  numero: string;
  emissao: string;
  cliente: string;
  cidade: string;
  uf: string;
  vendedor: string;
  departamento: string;
  formaPagamento: string;
  modelo: string;
  itens: VendaProduto[];
  quantidadeItens: number;
  total: number;
  custoReposicao: number;
  lucroBruto: number;
  margemBruta: number;
  coberturaCusto: number;
  empresaId?: string;
  empresaNome?: string;
  empresaCnpj?: string;
}

export interface PontoFaturamento {
  data: string;
  rotulo: string;
  total: number;
  totalAnterior?: number;
}

export interface ProdutoRankeado extends IndicadoresRentabilidade {
  id: string;
  chave?: string;
  empresaId?: string;
  empresaNome?: string;
  codigo: string;
  produto: string;
  departamento?: string;
  un: string;
  quantidade: number;
  faturamento: number;
  total: number;
  percentual: number;
}

export interface ItemRankeado {
  nome: string;
  total: number;
  percentual: number;
  quantidade?: number;
}

export interface ResumoVendas {
  faturamento: number;
  faturamentoBruto: number;
  descontos: number;
  frete: number;
  icmsSt: number;
  quantidadeItens: number;
  notas: number;
  clientes: number;
  clientesIdentificados: number;
  ticketMedio: number;
  itensPorNota: number;
  skusPorNota: number;
  taxaDesconto: number;
  taxaFrete: number;
  clientesRecorrentes: number;
  percentualRecorrencia: number;
  custoReposicao: number;
  lucroBruto: number;
  margemBruta: number;
  faturamentoComCusto: number;
  coberturaCusto: number;
  porDepartamento: ItemRankeado[];
  porVendedor: ItemRankeado[];
  porFormaPagamento: ItemRankeado[];
  porModeloDocumento: ItemRankeado[];
  porCidade: ItemRankeado[];
}

export interface DestaquesPeriodo {
  melhorDia?: { data: string; total: number; pedidos: number };
  maiorVenda?: { cliente: string; numero: string; total: number };
  topVendedor?: { nome: string; total: number; percentual: number };
  topDepartamento?: { nome: string; total: number; percentual: number };
  topPagamento?: { nome: string; total: number; percentual: number };
}

// ==========================================
// Tipos para Relatórios Avançados
// ==========================================

export type MetricaCurvaABC = "faturamento" | "lucro" | "quantidade" | "custo";

export interface ItemCurvaABC extends IndicadoresRentabilidade {
  id: string;
  chave?: string;
  empresaId?: string;
  empresaNome?: string;
  codigoReferencia: string;
  produto: string;
  departamento: string;
  un: string;
  quantidade: number;
  total: number;
  precoMedio: number;
  percentual: number;
  percentualAcumulado: number;
  valorClassificacao: number;
  classe: "A" | "B" | "C";
}

export interface RelatorioCurvaABC {
  itens: ItemCurvaABC[];
  metrica: MetricaCurvaABC;
  valorTotal: number;
  totalItens: number;
  resumoA: { valor: number; itens: number; percentualValor: number; percentualItens: number };
  resumoB: { valor: number; itens: number; percentualValor: number; percentualItens: number };
  resumoC: { valor: number; itens: number; percentualValor: number; percentualItens: number };
}

export interface ItemDepartamentoAnalise extends IndicadoresRentabilidade {
  documentos?: string[];
  nome: string;
  faturamento: number;
  percentual: number;
  quantidadeItens: number;
  quantidadeProdutosDistintos: number;
  pedidos: number;
  ticketMedio: number;
  descontoConcedido: number;
  taxaDesconto: number;
  produtos: {
    id: string;
    chave?: string;
    empresaNome?: string;
    codigoReferencia: string;
    produto: string;
    un: string;
    quantidade: number;
    total: number;
    precoMedio: number;
    percentual: number;
    custoReposicao: number;
    lucroBruto: number;
    margemBruta: number;
    faturamentoComCusto: number;
    coberturaCusto: number;
  }[];
}

export interface ItemVendedorAnalise extends IndicadoresRentabilidade {
  documentos?: string[];
  chave?: string;
  empresaNome?: string;
  nome: string;
  faturamento: number;
  percentual: number;
  pedidos: number;
  clientes: number;
  ticketMedio: number;
  quantidadeItens: number;
  produtosDistintos: number;
  descontoConcedido: number;
  taxaDesconto: number;
  principalProduto?: string;
}

export interface ItemClienteAnalise extends IndicadoresRentabilidade {
  documentos?: string[];
  chave?: string;
  empresaNome?: string;
  nome: string;
  cidade: string;
  uf: string;
  pedidos: number;
  quantidadeItens: number;
  produtosDistintos: number;
  faturamento: number;
  descontos: number;
  ticketMedio: number;
  percentual: number;
  percentualAcumulado: number;
  classe: "A" | "B" | "C";
}

export interface RelatorioClientes {
  itens: ItemClienteAnalise[];
}

export interface ItemDescontoAnalise {
  nome: string;
  faturamentoLiquido: number;
  desconto: number;
  taxaDesconto: number;
  pedidos?: number;
  custoReposicao: number;
  lucroBruto: number;
  margemBruta: number;
  coberturaCusto: number;
}

export interface RelatorioDescontos {
  porVendedor: ItemDescontoAnalise[];
  porDepartamento: ItemDescontoAnalise[];
  porFormaPagamento: ItemDescontoAnalise[];
}

export interface ItemDiaSemanaAnalise extends IndicadoresRentabilidade {
  dia: string;
  indice: number;
  faturamento: number;
  valorBruto: number;
  acrescimos: number;
  descontos: number;
  pedidos: number;
  ticketMedio: number;
  percentual: number;
  ocorrencias: number;
  faturamentoMedioPorOcorrencia: number;
  pedidosMediosPorOcorrencia: number;
}

export interface RelatorioSazonalidade {
  porDiaSemana: ItemDiaSemanaAnalise[];
  /** Mesmo indicador de dia da semana, porém separado por mês (AAAA-MM). */
  porMesDiaSemana: (ItemDiaSemanaAnalise & { mes: string })[];
  porQuinzena: (IndicadoresRentabilidade & {
    quinzena: string;
    faturamento: number;
    valorBruto: number;
    acrescimos: number;
    descontos: number;
    pedidos: number;
    ticketMedio: number;
    percentual: number;
  })[];
}

export interface ItemEvolucaoVendas extends IndicadoresRentabilidade {
  periodo: string;
  faturamento: number;
  /** Soma do valor bruto dos itens (antes de desconto/acréscimo). */
  valorBruto: number;
  /** Frete + seguro + outros lançados no item. */
  acrescimos: number;
  pedidos: number;
  ticketMedio: number;
  descontos: number;
  percentual: number;
}

export interface RelatorioEvolucaoVendas {
  diario: ItemEvolucaoVendas[];
  mensal: ItemEvolucaoVendas[];
}

export interface ItemProdutoPorDimensao extends IndicadoresRentabilidade {
  dimensao: string;
  produtoId: string;
  codigoReferencia: string;
  produto: string;
  departamento: string;
  un: string;
  quantidade: number;
  pedidos: number;
  descontos: number;
  faturamento: number;
}

/** Resultado comparável de cada empresa dentro de uma consulta consolidada. */
export interface ItemEmpresaAnalise extends IndicadoresRentabilidade {
  id: string;
  nome: string;
  cnpj?: string;
  faturamento: number;
  pedidos: number;
  quantidadeItens: number;
  produtosDistintos: number;
  descontos: number;
  ticketMedio: number;
  percentual: number;
}

export interface ItemGeograficoAnalise extends IndicadoresRentabilidade {
  documentos?: string[];
  cidade: string;
  uf: string;
  faturamento: number;
  frete: number;
  percentual: number;
  pedidos: number;
  clientes: number;
  ticketMedio: number;
}

export interface ItemFinanceiroAnalise extends IndicadoresRentabilidade {
  nome: string;
  total: number;
  percentual: number;
  pedidos: number;
  ticketMedio: number;
  descontoConcedido: number;
  taxaDesconto: number;
}

export type MetricaDeVendas = "faturamento" | "itens" | "notas" | "ticket";

export function valorItem(venda: VendaProduto): number {
  return valorLiquidoItem(venda);
}

/**
 * Resolvedor de fatores de embalagem para um conjunto de vendas.
 * Precisa do conjunto inteiro porque a âncora é a unidade irmã do produto.
 */
export function criarResolverFatores(vendas: VendaProduto[]) {
  const resolvedor = resolverUnidades(vendas as VendaParaFator[]);
  return (venda: VendaProduto): number | null => resolvedor.fator(venda).fator;
}

export type ResumoMargens = IndicadoresRentabilidade;

interface AcumuladorRentabilidade {
  faturamento: number;
  faturamentoComCusto: number;
  custoReposicao: number;
}

function novoAcumuladorRentabilidade(): AcumuladorRentabilidade {
  return { faturamento: 0, faturamentoComCusto: 0, custoReposicao: 0 };
}

function acumularRentabilidade(
  acumulador: AcumuladorRentabilidade,
  venda: VendaProduto,
  fator?: number | null,
): void {
  acumularMargemCalculada(acumulador, calcularMargemItem(venda, fator));
}

function acumularMargemCalculada(
  acumulador: AcumuladorRentabilidade,
  margem: ReturnType<typeof calcularMargemItem>,
): void {
  acumulador.faturamento += margem.receita;
  if (margem.custoTotal !== null) {
    acumulador.faturamentoComCusto += margem.receita;
    acumulador.custoReposicao += margem.custoTotal;
  }
}

function finalizarRentabilidade(
  acumulador: AcumuladorRentabilidade,
): IndicadoresRentabilidade {
  const lucroBruto = acumulador.faturamentoComCusto - acumulador.custoReposicao;
  return {
    custoReposicao: acumulador.custoReposicao,
    lucroBruto,
    margemBruta: calcularPercentual(lucroBruto, acumulador.faturamentoComCusto),
    faturamentoComCusto: acumulador.faturamentoComCusto,
    coberturaCusto: calcularPercentual(
      acumulador.faturamentoComCusto,
      acumulador.faturamento,
    ),
  };
}

export function resumirMargens(vendas: VendaProduto[]): ResumoMargens {
  const acumulador = novoAcumuladorRentabilidade();
  for (const venda of vendas) {
    acumularRentabilidade(acumulador, venda);
  }
  return finalizarRentabilidade(acumulador);
}

export function chaveDaNota(venda: VendaProduto | VendaComEmpresa): string {
  return identidadeDocumento(venda);
}

export function agruparVendasPorNota(vendas: (VendaProduto | VendaComEmpresa)[]): VendaAgrupada[] {
  const notas = new Map<string, VendaAgrupada>();
  for (const venda of vendas) {
    const vEmp = venda as VendaComEmpresa;
    const numero = venda.nf_numero?.trim() || "Sem número";
    const chave = chaveDaNota(venda);
    const atual = notas.get(chave);
    const qtdItem = paraNumero(venda.produto_qtde);
    const totalItem = valorItem(venda);

    if (atual) {
      atual.itens.push(venda);
      atual.quantidadeItens += qtdItem;
      atual.total += totalItem;
      continue;
    }
    notas.set(chave, {
      id: chave,
      numero,
      emissao: venda.nf_dt_emissao,
      cliente: venda.cliente_nome?.trim() || "Cliente não identificado",
      cidade: venda.cliente_cidade?.trim() || "",
      uf: venda.cliente_uf?.trim() || "",
      vendedor: venda.vendedor_nome?.trim() || "Sem vendedor",
      departamento: venda.produto_departamento?.trim() || "Sem departamento",
      formaPagamento: venda.nf_forma_pagto?.trim() || "Não informado",
      modelo: venda.nf_modelo?.trim() || "55",
      itens: [venda],
      quantidadeItens: qtdItem,
      total: totalItem,
      custoReposicao: 0,
      lucroBruto: 0,
      margemBruta: 0,
      coberturaCusto: 0,
      empresaId: vEmp.empresa_id,
      empresaNome: vEmp.empresa_nome,
      empresaCnpj: vEmp.empresa_cnpj,
    });
  }
  return [...notas.values()].map((nota) => {
    const margem = resumirMargens(nota.itens);
    return {
      ...nota,
      custoReposicao: margem.custoReposicao,
      lucroBruto: margem.lucroBruto,
      margemBruta: margem.margemBruta,
      coberturaCusto: margem.coberturaCusto,
    };
  }).sort(
    (a, b) => dataParaOrdem(b.emissao) - dataParaOrdem(a.emissao),
  );
}

export function isClienteConsumidorGenerico(nome: string | null | undefined): boolean {
  if (!nome) return true;
  const limpo = nome.trim().toUpperCase();
  const termos = [
    "CONSUMIDOR",
    "CONSUMIDOR FINAL",
    "CLIENTE NAO IDENTIFICADO",
    "CLIENTE NÃO IDENTIFICADO",
    "NAO IDENTIFICADO",
    "NÃO IDENTIFICADO",
    "VENDA A VISTA",
    "VENDA BALCAO",
    "VENDA BALCÃO",
    "CLIENTE BALCAO",
    "CLIENTE BALCÃO",
    "DIVERSOS",
    "CLIENTE DIVERSOS",
    "SEM CADASTRO",
    "NAO INFORMADO",
    "NÃO INFORMADO",
    "SEM CLIENTE",
  ];
  return termos.some((t) => limpo === t || limpo.startsWith("CONSUMIDOR"));
}

export function resumoVendas(vendas: VendaProduto[]): ResumoVendas {
  const clienteNotasCount = new Map<string, Set<string>>();
  const clientesGenericos = new Set<string>();
  const departamentos = new Map<string, number>();
  const vendedores = new Map<string, number>();
  const formasPagamento = new Map<string, number>();
  const modelosDocumento = new Map<string, number>();
  const cidades = new Map<string, number>();
  const skusPorNotaMap = new Map<string, Set<string>>();

  const rentabilidade = novoAcumuladorRentabilidade();
  let faturamento = 0;
  let faturamentoBruto = 0;
  let descontos = 0;
  let frete = 0;
  let icmsSt = 0;
  let quantidadeItens = 0;

  for (const venda of vendas) {
    const total = valorItem(venda);
    const desc = paraNumero(venda.produto_vlr_desconto);
    const frt = paraNumero(venda.produto_vlr_frete);
    const st = paraNumero(venda.produto_vlr_icms_stb);
    const qtd = paraNumero(venda.produto_qtde);
    const chaveNota = chaveDaNota(venda);
    const sku = identidadeItem(venda);
    const skusDaNota = skusPorNotaMap.get(chaveNota) ?? new Set<string>();
    skusDaNota.add(sku);
    skusPorNotaMap.set(chaveNota, skusDaNota);

    acumularRentabilidade(rentabilidade, venda);
    faturamento += total;
    faturamentoBruto += valorBrutoItem(venda);
    descontos += desc;
    frete += frt;
    icmsSt += st;
    quantidadeItens += qtd;

    const nomeCliente = venda.cliente_nome?.trim().toUpperCase() || "CLIENTE NÃO IDENTIFICADO";
    const chaveCliente = identidadeCliente(venda);
    if (isClienteConsumidorGenerico(nomeCliente)) clientesGenericos.add(chaveCliente);
    const notasDoCli = clienteNotasCount.get(chaveCliente) ?? new Set<string>();
    notasDoCli.add(chaveNota);
    clienteNotasCount.set(chaveCliente, notasDoCli);

    somar(departamentos, venda.produto_departamento, total, "Sem departamento");
    somar(vendedores, venda.vendedor_nome, total, "Sem vendedor");
    somar(formasPagamento, venda.nf_forma_pagto, total, "Não informado");
    somar(modelosDocumento, venda.nf_modelo, total, "Não informado");
    if (venda.cliente_cidade?.trim()) {
      const cid = `${venda.cliente_cidade.trim()}${venda.cliente_uf ? ` - ${venda.cliente_uf.trim()}` : ""}`;
      somar(cidades, cid, total, "Outros");
    }
  }

  // A chave e a normalização são as mesmas do agrupamento detalhado.
  // O resumo não precisa materializar, ordenar ou recalcular margem por nota.
  const totalNotas = skusPorNotaMap.size;
  const ticketMedio = totalNotas ? faturamento / totalNotas : 0;
  const itensPorNota = totalNotas ? quantidadeItens / totalNotas : 0;
  let totalSkusNasNotas = 0;
  for (const skus of skusPorNotaMap.values()) totalSkusNasNotas += skus.size;
  const skusPorNota = totalNotas ? totalSkusNasNotas / totalNotas : 0;
  const taxaDesconto = calcularPercentual(descontos, faturamentoBruto);
  const taxaFrete = calcularPercentual(frete, faturamento);

  let clientesCadastradosCount = 0;
  let clientesRecorrentes = 0;
  for (const [nomeCli, notasDoCli] of clienteNotasCount.entries()) {
    if (!clientesGenericos.has(nomeCli)) {
      clientesCadastradosCount++;
      if (notasDoCli.size >= 2) clientesRecorrentes++;
    }
  }
  const totalClientes = clienteNotasCount.size;
  const percentualRecorrencia =
    clientesCadastradosCount > 0 ? (clientesRecorrentes / clientesCadastradosCount) * 100 : 0;
  const margens = finalizarRentabilidade(rentabilidade);

  return {
    faturamento,
    faturamentoBruto,
    descontos,
    frete,
    icmsSt,
    quantidadeItens,
    notas: totalNotas,
    clientes: totalClientes,
    clientesIdentificados: clientesCadastradosCount,
    ticketMedio,
    itensPorNota,
    skusPorNota,
    taxaDesconto,
    taxaFrete,
    clientesRecorrentes,
    percentualRecorrencia,
    ...margens,
    porDepartamento: rankear(departamentos, faturamento),
    porVendedor: rankear(vendedores, faturamento),
    porFormaPagamento: rankear(formasPagamento, faturamento),
    porModeloDocumento: rankear(modelosDocumento, faturamento),
    porCidade: rankear(cidades, faturamento),
  };
}

/** Consolidação canônica por produto; a apresentação define os rótulos e a métrica. */
export function consolidarProdutosVenda(vendas: readonly VendaProduto[]) {
  const produtos = new Map<string, {
    id: string; chave: string; empresaId: string; empresaNome: string; codigo: string; produto?: string; departamento?: string;
    un: string; quantidade: number; rentabilidade: AcumuladorRentabilidade; documentos: Set<string>;
  }>();
  for (const venda of vendas) {
    const id = normalizarCodigoProduto(venda.produto_id);
    const chave = identidadeItem(venda);
    const origem = venda as VendaComEmpresa;
    let atual = produtos.get(chave);
    if (!atual) {
      atual = {
        id, chave, empresaId: unidadeComercial(venda), empresaNome: origem.empresa_nome || venda.empresa_razao || unidadeComercial(venda), codigo: venda.produto_codigo_auxiliar?.trim() || "",
        produto: venda.produto_descricao?.trim(),
        departamento: venda.produto_departamento?.trim(),
        un: venda.produto_un?.trim() || "UN",
        quantidade: 0, rentabilidade: novoAcumuladorRentabilidade(), documentos: new Set<string>(),
      };
      produtos.set(chave, atual);
    }
    atual.quantidade += paraNumero(venda.produto_qtde);
    atual.documentos.add(chaveDaNota(venda));
    acumularRentabilidade(atual.rentabilidade, venda);
  }
  return [...produtos.values()].map(({ rentabilidade, documentos, ...produto }) => ({
    ...produto, documentos: [...documentos], faturamento: rentabilidade.faturamento,
    ...finalizarRentabilidade(rentabilidade),
  }));
}

export function produtosMaisVendidos(
  vendas: VendaProduto[],
  limite = 6,
  metrica: "faturamento" | "lucro" = "faturamento",
): ProdutoRankeado[] {
  return rankearProdutosConsolidados(consolidarProdutosVenda(vendas), limite, metrica);
}

export type ProdutoConsolidado = ReturnType<typeof consolidarProdutosVenda>[number];

export function rankearProdutosConsolidados(
  produtos: readonly ProdutoConsolidado[],
  limite = 6,
  metrica: "faturamento" | "lucro" = "faturamento",
): ProdutoRankeado[] {
  const consolidados = produtos.map(p => ({
    ...p, produto: p.produto || "Produto não identificado",
  }));
  const totalMetrica = consolidados.reduce(
    (total, item) => total + Math.max(0, metrica === "lucro" ? item.lucroBruto : item.faturamento),
    0,
  );
  return consolidados
    .map((p) => {
      const total = metrica === "lucro" ? p.lucroBruto : p.faturamento;
      return {
        ...p,
        total,
        percentual: calcularPercentual(Math.max(0, total), totalMetrica),
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, limite);
}

// ==========================================
// Funções Analíticas Especializadas
// ==========================================

export function calcularCurvaABC(
  vendas: VendaProduto[],
  metrica: MetricaCurvaABC = "faturamento",
): RelatorioCurvaABC {
  return classificarProdutosABC(consolidarProdutosVenda(vendas), metrica);
}

export function classificarProdutosABC(
  produtos: readonly ProdutoConsolidado[],
  metrica: MetricaCurvaABC = "faturamento",
): RelatorioCurvaABC {
  const valorDaMetrica = (
    item: { total: number; quantidade: number } & IndicadoresRentabilidade,
  ) => {
    if (metrica === "lucro") return Math.max(0, item.lucroBruto);
    if (metrica === "quantidade") return Math.max(0, item.quantidade);
    if (metrica === "custo") return Math.max(0, item.custoReposicao);
    return Math.max(0, item.total);
  };
  const produtosOrdenados = produtos
    .map(({ codigo, faturamento, ...produto }) => {
      const item = {
        ...produto,
        codigoReferencia: codigo,
        produto: produto.produto || "Produto sem descrição",
        departamento: produto.departamento || "Sem departamento",
        total: faturamento,
      };
      return { ...item, valorClassificacao: valorDaMetrica(item) };
    })
    .sort((a, b) => b.valorClassificacao - a.valorClassificacao);
  const valorTotal = produtosOrdenados.reduce(
    (total, produto) => total + produto.valorClassificacao,
    0,
  );

  let acumulado = 0;
  let valorA = 0, itensA = 0;
  let valorB = 0, itensB = 0;
  let valorC = 0, itensC = 0;

  const itensABC: ItemCurvaABC[] = produtosOrdenados.map((p) => {
    acumulado += p.valorClassificacao;
    const percentual = calcularPercentual(p.valorClassificacao, valorTotal);
    const percentualAcumulado = calcularPercentual(acumulado, valorTotal);

    const percentualAnterior = valorTotal > 0
      ? ((acumulado - p.valorClassificacao) / valorTotal) * 100
      : 100;
    const classe = classificarCurvaABC(percentualAnterior);
    if (classe === "A") {
      valorA += p.valorClassificacao;
      itensA += 1;
    } else if (classe === "B") {
      valorB += p.valorClassificacao;
      itensB += 1;
    } else {
      valorC += p.valorClassificacao;
      itensC += 1;
    }

    const precoMedio = p.quantidade > 0 ? p.total / p.quantidade : 0;

    return {
      ...p,
      precoMedio,
      percentual,
      percentualAcumulado,
      classe,
    };
  });

  const totalItens = itensABC.length || 1;

  return {
    itens: itensABC,
    metrica,
    valorTotal,
    totalItens: itensABC.length,
    resumoA: {
      valor: valorA,
      itens: itensA,
      percentualValor: calcularPercentual(valorA, valorTotal),
      percentualItens: calcularPercentual(itensA, totalItens),
    },
    resumoB: {
      valor: valorB,
      itens: itensB,
      percentualValor: calcularPercentual(valorB, valorTotal),
      percentualItens: calcularPercentual(itensB, totalItens),
    },
    resumoC: {
      valor: valorC,
      itens: itensC,
      percentualValor: calcularPercentual(valorC, valorTotal),
      percentualItens: calcularPercentual(itensC, totalItens),
    },
  };
}

export function analiseDepartamentos(vendas: VendaProduto[], dimensao: (venda: VendaProduto) => string = venda => venda.produto_departamento?.trim() || "Sem departamento"): ItemDepartamentoAnalise[] {
  const deptosMap = new Map<
    string,
    {
      nome: string;
      faturamento: number;
      desconto: number;
      quantidadeItens: number;
      notas: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
      produtosMap: Map<string, {
        id: string;
        chave: string;
        empresaNome: string;
        codigoReferencia: string;
        produto: string;
        un: string;
        quantidade: number;
        total: number;
        rentabilidade: AcumuladorRentabilidade;
      }>;
    }
  >();

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const nomeDepto = dimensao(venda);
    const total = valorItem(venda);
    const qtd = paraNumero(venda.produto_qtde);
    const idProd = normalizarCodigoProduto(venda.produto_id);
    const nomeProd = venda.produto_descricao?.trim() || "Produto sem descrição";
    const chaveProd = identidadeItem(venda);

    faturamentoTotal += total;

    let depto = deptosMap.get(nomeDepto);
    if (!depto) {
      depto = {
        nome: nomeDepto,
        faturamento: 0,
        desconto: 0,
        quantidadeItens: 0,
        notas: new Set(),
        rentabilidade: novoAcumuladorRentabilidade(),
        produtosMap: new Map(),
      };
      deptosMap.set(nomeDepto, depto);
    }

    depto.faturamento += total;
    depto.desconto += paraNumero(venda.produto_vlr_desconto);
    depto.quantidadeItens += qtd;
    depto.notas.add(chaveDaNota(venda));
    acumularRentabilidade(depto.rentabilidade, venda);

    const prodAtual = depto.produtosMap.get(chaveProd);
    if (prodAtual) {
      prodAtual.total += total;
      prodAtual.quantidade += qtd;
      acumularRentabilidade(prodAtual.rentabilidade, venda);
    } else {
      const rentabilidade = novoAcumuladorRentabilidade();
      acumularRentabilidade(rentabilidade, venda);
      depto.produtosMap.set(chaveProd, {
        id: idProd,
        chave: chaveProd,
        empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
        codigoReferencia: venda.produto_codigo_auxiliar?.trim() || "",
        produto: nomeProd,
        un: venda.produto_un?.trim() || "UN",
        quantidade: qtd,
        total,
        rentabilidade,
      });
    }
  }

  return [...deptosMap.values()]
    .map((d) => {
      const produtos = [...d.produtosMap.values()]
        .map(({ rentabilidade, ...p }) => ({
          ...p,
          ...finalizarRentabilidade(rentabilidade),
          precoMedio: p.quantidade > 0 ? p.total / p.quantidade : 0,
          percentual: d.faturamento > 0 ? (p.total / d.faturamento) * 100 : 0,
        }))
        .sort((a, b) => b.total - a.total);

      return {
        nome: d.nome,
        faturamento: d.faturamento,
        percentual: faturamentoTotal > 0 ? (d.faturamento / faturamentoTotal) * 100 : 0,
        quantidadeItens: d.quantidadeItens,
        quantidadeProdutosDistintos: produtos.length,
        documentos: [...d.notas],
        pedidos: d.notas.size,
        ticketMedio: d.notas.size > 0 ? d.faturamento / d.notas.size : 0,
        descontoConcedido: d.desconto,
        taxaDesconto: calcularPercentual(d.desconto, d.faturamento + d.desconto),
        ...finalizarRentabilidade(d.rentabilidade),
        produtos,
      };
    })
    .sort((a, b) => b.faturamento - a.faturamento);
}

export function analiseVendedores(vendas: VendaProduto[]): ItemVendedorAnalise[] {
  const vendedoresMap = new Map<
    string,
    {
      chave: string;
      empresaNome: string;
      nome: string;
      faturamento: number;
      faturamentoBruto: number;
      desconto: number;
      quantidadeItens: number;
      notas: Set<string>;
      clientes: Set<string>;
      produtosMap: Map<string, number>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const nomeVend = venda.vendedor_nome?.trim() || "Sem vendedor";
    const total = valorItem(venda);
    const bruto = valorBrutoItem(venda);
    const desc = paraNumero(venda.produto_vlr_desconto);
    const qtd = paraNumero(venda.produto_qtde);
    const chaveNota = chaveDaNota(venda);
    const cliente = venda.cliente_nome?.trim().toUpperCase();
    const nomeProd = venda.produto_descricao?.trim() || "Produto";

    faturamentoTotal += total;

    const chave = identidadeVendedor(venda);
    let vend = vendedoresMap.get(chave);
    if (!vend) {
      vend = {
        chave,
        empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
        nome: nomeVend,
        faturamento: 0,
        faturamentoBruto: 0,
        desconto: 0,
        quantidadeItens: 0,
        notas: new Set(),
        clientes: new Set(),
        produtosMap: new Map(),
        rentabilidade: novoAcumuladorRentabilidade(),
      };
      vendedoresMap.set(chave, vend);
    }

    vend.faturamento += total;
    vend.faturamentoBruto += bruto;
    vend.desconto += desc;
    vend.quantidadeItens += qtd;
    vend.notas.add(chaveNota);
    acumularRentabilidade(vend.rentabilidade, venda);
    if (cliente && !isClienteConsumidorGenerico(cliente)) {
      vend.clientes.add(identidadeCliente(venda));
    }
    vend.produtosMap.set(nomeProd, (vend.produtosMap.get(nomeProd) ?? 0) + total);
  }

  return [...vendedoresMap.values()]
    .map((v) => {
      const topProd = [...v.produtosMap.entries()].sort((a, b) => b[1] - a[1])[0];
      const pedidos = v.notas.size;
      const taxaDesconto = calcularPercentual(v.desconto, v.faturamentoBruto);

      return {
        chave: v.chave,
        empresaNome: v.empresaNome,
        nome: v.nome,
        documentos: [...v.notas],
        faturamento: v.faturamento,
        percentual: faturamentoTotal > 0 ? (v.faturamento / faturamentoTotal) * 100 : 0,
        pedidos,
        clientes: v.clientes.size,
        quantidadeItens: v.quantidadeItens,
        produtosDistintos: v.produtosMap.size,
        ticketMedio: pedidos > 0 ? v.faturamento / pedidos : 0,
        descontoConcedido: v.desconto,
        taxaDesconto,
        principalProduto: topProd ? topProd[0] : undefined,
        ...finalizarRentabilidade(v.rentabilidade),
      };
    })
    .sort((a, b) => b.faturamento - a.faturamento);
}

export function analiseClientes(vendas: VendaProduto[]): RelatorioClientes {
  const clientesMap = new Map<
    string,
    {
      chave: string;
      empresaNome: string;
      nome: string;
      cidade: string;
      uf: string;
      faturamento: number;
      descontos: number;
      quantidadeItens: number;
      notas: Set<string>;
      produtos: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const nome = venda.cliente_nome?.trim() || "Cliente não identificado";
    const total = valorItem(venda);
    const desc = paraNumero(venda.produto_vlr_desconto);
    const qtd = paraNumero(venda.produto_qtde);
    const chaveNota = chaveDaNota(venda);

    faturamentoTotal += total;

    const chave = identidadeCliente(venda);
    let cli = clientesMap.get(chave);
    if (!cli) {
      cli = {
        chave,
        empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
        nome,
        cidade: venda.cliente_cidade?.trim() || "—",
        uf: venda.cliente_uf?.trim() || "—",
        faturamento: 0,
        descontos: 0,
        quantidadeItens: 0,
        notas: new Set(),
        produtos: new Set(),
        rentabilidade: novoAcumuladorRentabilidade(),
      };
      clientesMap.set(chave, cli);
    }

    cli.faturamento += total;
    cli.descontos += desc;
    cli.quantidadeItens += qtd;
    cli.notas.add(chaveNota);
    acumularRentabilidade(cli.rentabilidade, venda);
    cli.produtos.add(
      identidadeItem(venda),
    );
  }

  const clientesOrdenados = [...clientesMap.values()].sort((a, b) => b.faturamento - a.faturamento);

  let acumulado = 0;
  const itensClientes: ItemClienteAnalise[] = clientesOrdenados.map((c) => {
    acumulado += c.faturamento;
    const pedidos = c.notas.size;
    const percentual = faturamentoTotal > 0 ? (c.faturamento / faturamentoTotal) * 100 : 0;
    const percentualAcumulado = faturamentoTotal > 0 ? (acumulado / faturamentoTotal) * 100 : 0;
    const percentualAnterior = calcularPercentual(acumulado - c.faturamento, faturamentoTotal);
    const classe = classificarCurvaABC(percentualAnterior);

    return {
      chave: c.chave,
      empresaNome: c.empresaNome,
      nome: c.nome,
      cidade: c.cidade,
      uf: c.uf,
      documentos: [...c.notas],
      pedidos,
      quantidadeItens: c.quantidadeItens,
      produtosDistintos: c.produtos.size,
      faturamento: c.faturamento,
      descontos: c.descontos,
      ticketMedio: pedidos > 0 ? c.faturamento / pedidos : 0,
      percentual,
      percentualAcumulado,
      classe,
      ...finalizarRentabilidade(c.rentabilidade),
    };
  });

  return { itens: itensClientes };
}

/**
 * Separa os indicadores por empresa sem alterar os cálculos consolidados dos
 * relatórios. A chave da nota inclui a empresa, evitando colisão de números
 * de NF emitidos por filiais diferentes.
 */
export function analiseEmpresas(vendas: (VendaProduto | VendaComEmpresa)[]): ItemEmpresaAnalise[] {
  const empresas = new Map<
    string,
    Omit<
      ItemEmpresaAnalise,
      "pedidos" | "ticketMedio" | "percentual" | "produtosDistintos" | keyof IndicadoresRentabilidade
    > & {
      notas: Set<string>;
      produtos: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();

  for (const venda of vendas) {
    const vendaEmpresa = venda as VendaComEmpresa;
    const id = vendaEmpresa.empresa_id || venda.empresa_codigo?.trim() || "sem-empresa";
    const atual = empresas.get(id) ?? {
      id,
      nome: vendaEmpresa.empresa_nome?.trim() || venda.empresa_razao?.trim() || `Empresa ${venda.empresa_codigo || "não identificada"}`,
      cnpj: vendaEmpresa.empresa_cnpj,
      faturamento: 0,
      quantidadeItens: 0,
      descontos: 0,
      notas: new Set<string>(),
      produtos: new Set<string>(),
      rentabilidade: novoAcumuladorRentabilidade(),
    };

    atual.faturamento += valorItem(venda);
    atual.quantidadeItens += paraNumero(venda.produto_qtde);
    atual.descontos += paraNumero(venda.produto_vlr_desconto);
    atual.notas.add(chaveDaNota(venda));
    acumularRentabilidade(atual.rentabilidade, venda);
    atual.produtos.add(
      `${String(venda.produto_id ?? "").trim()}|${venda.produto_descricao?.trim() ?? ""}`,
    );
    empresas.set(id, atual);
  }

  const faturamentoTotal = [...empresas.values()].reduce((total, empresa) => total + empresa.faturamento, 0);
  return [...empresas.values()]
    .map(({ notas, produtos, rentabilidade, ...empresa }) => ({
      ...empresa,
      ...finalizarRentabilidade(rentabilidade),
      pedidos: notas.size,
      produtosDistintos: produtos.size,
      ticketMedio: notas.size > 0 ? empresa.faturamento / notas.size : 0,
      percentual: faturamentoTotal > 0 ? (empresa.faturamento / faturamentoTotal) * 100 : 0,
    }))
    .sort((a, b) => b.faturamento - a.faturamento);
}

export function analiseDescontos(vendas: VendaProduto[]): RelatorioDescontos {
  type AcumuladoDesconto = {
    faturamento: number;
    faturamentoComCusto: number;
    custoReposicao: number;
    bruto: number;
    desconto: number;
    notas: Set<string>;
  };
  const novoAcumulado = (): AcumuladoDesconto => ({
    faturamento: 0,
    faturamentoComCusto: 0,
    custoReposicao: 0,
    bruto: 0,
    desconto: 0,
    notas: new Set(),
  });
  const vendMap = new Map<string, AcumuladoDesconto>();
  const deptoMap = new Map<string, AcumuladoDesconto>();
  const formaPagamentoMap = new Map<string, AcumuladoDesconto>();

  for (const venda of vendas) {
    const total = valorItem(venda);
    const bruto = valorBrutoItem(venda);
    const desc = paraNumero(venda.produto_vlr_desconto);
    const chaveNota = chaveDaNota(venda);
    const vend = venda.vendedor_nome?.trim() || "Sem vendedor";
    const depto = venda.produto_departamento?.trim() || "Sem departamento";
    const formaPagamento = venda.nf_forma_pagto?.trim() || "Não informado";
    const margem = calcularMargemItem(venda);
    const acumular = (dados: AcumuladoDesconto) => {
      dados.faturamento += total;
      dados.bruto += bruto;
      dados.desconto += desc;
      dados.notas.add(chaveNota);
      if (margem.custoTotal !== null) {
        dados.faturamentoComCusto += total;
        dados.custoReposicao += margem.custoTotal;
      }
    };

    // Vendedor
    let vData = vendMap.get(vend);
    if (!vData) {
      vData = novoAcumulado();
      vendMap.set(vend, vData);
    }
    acumular(vData);

    // Departamento
    let dData = deptoMap.get(depto);
    if (!dData) {
      dData = novoAcumulado();
      deptoMap.set(depto, dData);
    }
    acumular(dData);

    // Forma de pagamento
    let fpData = formaPagamentoMap.get(formaPagamento);
    if (!fpData) {
      fpData = novoAcumulado();
      formaPagamentoMap.set(formaPagamento, fpData);
    }
    acumular(fpData);

  }

  function formatarRankingDesconto(map: Map<string, AcumuladoDesconto>): ItemDescontoAnalise[] {
    return [...map.entries()]
      .map(([nome, d]) => {
        const lucroBruto = d.faturamentoComCusto - d.custoReposicao;
        return {
          nome,
          faturamentoLiquido: d.faturamento,
          desconto: d.desconto,
          taxaDesconto: calcularPercentual(d.desconto, d.bruto),
          pedidos: d.notas.size,
          custoReposicao: d.custoReposicao,
          lucroBruto,
          margemBruta: calcularPercentual(lucroBruto, d.faturamentoComCusto),
          coberturaCusto: calcularPercentual(d.faturamentoComCusto, d.faturamento),
        };
      })
      .sort((a, b) => b.desconto - a.desconto);
  }

  return {
    porVendedor: formatarRankingDesconto(vendMap),
    porDepartamento: formatarRankingDesconto(deptoMap),
    porFormaPagamento: formatarRankingDesconto(formaPagamentoMap),
  };
}

export function extrairDataInfo(
  dataStr: string | null | undefined,
): { dia: number; mes: number; ano: number; dayOfWeek: number } | null {
  if (!dataStr) return null;
  const texto = String(dataStr).trim();
  if (!texto) return null;

  // Se contiver '/', ex: '02/09/2026' ou '02/09/2026 14:30:00'
  if (texto.includes("/")) {
    const apenasData = texto.split(" ")[0].split("T")[0];
    const partes = apenasData.split("/");
    if (partes.length >= 3) {
      const p0 = parseInt(partes[0], 10);
      const p1 = parseInt(partes[1], 10);
      const p2 = parseInt(partes[2], 10);

      let dia = p0;
      let mes = p1;
      let ano = p2;

      // Se o primeiro campo for o ano (ex: 2026/09/02)
      if (p0 > 1000) {
        ano = p0;
        mes = p1;
        dia = p2;
      }

      if (!isNaN(dia) && !isNaN(mes) && !isNaN(ano) && ano > 1900) {
        const d = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
        return { dia, mes, ano, dayOfWeek: d.getUTCDay() };
      }
    }
  }

  // Se contiver '-', ex: '2026-09-02' ou '2026-09-02T14:30:00'
  if (texto.includes("-")) {
    const apenasData = texto.split(" ")[0].split("T")[0];
    const partes = apenasData.split("-");
    if (partes.length >= 3) {
      const p0 = parseInt(partes[0], 10);
      const p1 = parseInt(partes[1], 10);
      const p2 = parseInt(partes[2], 10);

      let ano = p0;
      let mes = p1;
      let dia = p2;

      // Se for DD-MM-AAAA
      if (p2 > 1000) {
        dia = p0;
        mes = p1;
        ano = p2;
      }

      if (!isNaN(dia) && !isNaN(mes) && !isNaN(ano) && ano > 1900) {
        const d = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
        return { dia, mes, ano, dayOfWeek: d.getUTCDay() };
      }
    }
  }

  const d = new Date(texto);
  if (!isNaN(d.getTime())) {
    return {
      dia: d.getUTCDate(),
      mes: d.getUTCMonth() + 1,
      ano: d.getUTCFullYear(),
      dayOfWeek: d.getUTCDay(),
    };
  }

  return null;
}

export function analiseSazonalidade(
  vendas: VendaProduto[],
  periodo?: Periodo,
  /** Fator de embalagem por venda (ver `criarResolverFatores`). */
  fatorDe?: (venda: VendaProduto) => number | null,
): RelatorioSazonalidade {
  const nomesDias = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];

  const diasSemanaMap = new Map<
    number,
    {
      faturamento: number;
      bruto: number;
      acrescimos: number;
      descontos: number;
      notas: Set<string>;
      ocorrencias: number;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();
  for (let i = 0; i < 7; i++) {
    diasSemanaMap.set(i, {
      faturamento: 0,
      bruto: 0,
      acrescimos: 0,
      descontos: 0,
      notas: new Set(),
      ocorrencias: 0,
      rentabilidade: novoAcumuladorRentabilidade(),
    });
  }

  const mesDiaMap = new Map<
    string,
    {
      dia: number;
      mes: string;
      faturamento: number;
      bruto: number;
      acrescimos: number;
      descontos: number;
      notas: Set<string>;
      ocorrencias: number;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();
  function acumuladorMesDia(chave: string, dia: number, mes: string) {
    let item = mesDiaMap.get(chave);
    if (!item) {
      item = {
        dia,
        mes,
        faturamento: 0,
        bruto: 0,
        acrescimos: 0,
        descontos: 0,
        notas: new Set(),
        ocorrencias: 0,
        rentabilidade: novoAcumuladorRentabilidade(),
      };
      mesDiaMap.set(chave, item);
    }
    return item;
  }

  if (periodo) {
    const cursor = new Date(`${periodo.inicial}T00:00:00Z`);
    const fim = new Date(`${periodo.final}T00:00:00Z`);
    while (cursor <= fim) {
      const item = diasSemanaMap.get(cursor.getUTCDay());
      if (item) item.ocorrencias += 1;
      const mesChave = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
      acumuladorMesDia(`${mesChave}|${cursor.getUTCDay()}`, cursor.getUTCDay(), mesChave).ocorrencias += 1;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const quinzena1 = {
    faturamento: 0,
    bruto: 0,
    acrescimos: 0,
    descontos: 0,
    notas: new Set<string>(),
    rentabilidade: novoAcumuladorRentabilidade(),
  };
  const quinzena2 = {
    faturamento: 0,
    bruto: 0,
    acrescimos: 0,
    descontos: 0,
    notas: new Set<string>(),
    rentabilidade: novoAcumuladorRentabilidade(),
  };

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const total = valorItem(venda);
    const brutoItem = valorBrutoItem(venda);
    const descontoItem = paraNumero(venda.produto_vlr_desconto);
    const acrescimoItem =
      paraNumero(venda.produto_vlr_frete) +
      paraNumero(venda.produto_vlr_seguro) +
      paraNumero(venda.produto_vlr_outros);
    const chaveNota = chaveDaNota(venda);
    const infoData = extrairDataInfo(venda.nf_dt_emissao);

    faturamentoTotal += total;

    if (infoData) {
      const diaData = diasSemanaMap.get(infoData.dayOfWeek);
      if (diaData) {
        diaData.faturamento += total;
        diaData.bruto += brutoItem;
        diaData.acrescimos += acrescimoItem;
        diaData.descontos += descontoItem;
        diaData.notas.add(chaveNota);
        acumularRentabilidade(diaData.rentabilidade, venda, fatorDe?.(venda));
      }

      const mesVenda = `${infoData.ano}-${String(infoData.mes).padStart(2, "0")}`;
      const md = acumuladorMesDia(`${mesVenda}|${infoData.dayOfWeek}`, infoData.dayOfWeek, mesVenda);
      md.faturamento += total;
      md.bruto += brutoItem;
      md.acrescimos += acrescimoItem;
      md.notas.add(chaveNota);
      acumularRentabilidade(md.rentabilidade, venda, fatorDe?.(venda));

      if (infoData.dia <= 15) {
        quinzena1.faturamento += total;
        quinzena1.bruto += brutoItem;
        quinzena1.acrescimos += acrescimoItem;
        quinzena1.descontos += descontoItem;
        quinzena1.notas.add(chaveNota);
        acumularRentabilidade(quinzena1.rentabilidade, venda, fatorDe?.(venda));
      } else {
        quinzena2.faturamento += total;
        quinzena2.bruto += brutoItem;
        quinzena2.acrescimos += acrescimoItem;
        quinzena2.descontos += descontoItem;
        quinzena2.notas.add(chaveNota);
        acumularRentabilidade(quinzena2.rentabilidade, venda, fatorDe?.(venda));
      }
    }
  }

  const porDiaSemana: ItemDiaSemanaAnalise[] = [1, 2, 3, 4, 5, 6, 0].map((indice) => {
    const d = diasSemanaMap.get(indice)!;
    const pedidos = d.notas.size;
    const ocorrencias = d.ocorrencias || 1;
    return {
      dia: nomesDias[indice],
      indice,
      faturamento: d.faturamento,
      valorBruto: d.bruto,
      acrescimos: d.acrescimos,
      descontos: d.descontos,
      pedidos,
      ticketMedio: pedidos > 0 ? d.faturamento / pedidos : 0,
      percentual:
        faturamentoTotal > 0 ? (d.faturamento / faturamentoTotal) * 100 : 0,
      ocorrencias,
      faturamentoMedioPorOcorrencia: d.faturamento / ocorrencias,
      pedidosMediosPorOcorrencia: pedidos / ocorrencias,
      ...finalizarRentabilidade(d.rentabilidade),
    };
  });

  const porQuinzena = [
    {
      quinzena: "1ª Quinzena (Dias 01 a 15)",
      faturamento: quinzena1.faturamento,
      valorBruto: quinzena1.bruto,
      acrescimos: quinzena1.acrescimos,
      descontos: quinzena1.descontos,
      pedidos: quinzena1.notas.size,
      ticketMedio: quinzena1.notas.size > 0 ? quinzena1.faturamento / quinzena1.notas.size : 0,
      percentual: faturamentoTotal > 0 ? (quinzena1.faturamento / faturamentoTotal) * 100 : 0,
      ...finalizarRentabilidade(quinzena1.rentabilidade),
    },
    {
      quinzena: "2ª Quinzena (Dias 16 em diante)",
      faturamento: quinzena2.faturamento,
      valorBruto: quinzena2.bruto,
      acrescimos: quinzena2.acrescimos,
      descontos: quinzena2.descontos,
      pedidos: quinzena2.notas.size,
      ticketMedio: quinzena2.notas.size > 0 ? quinzena2.faturamento / quinzena2.notas.size : 0,
      percentual: faturamentoTotal > 0 ? (quinzena2.faturamento / faturamentoTotal) * 100 : 0,
      ...finalizarRentabilidade(quinzena2.rentabilidade),
    },
  ];

  const porMesDiaSemana = [...mesDiaMap.values()]
    .sort((a, b) => a.mes.localeCompare(b.mes) || a.dia - b.dia)
    .map((d) => {
      const pedidos = d.notas.size;
      const ocorrencias = d.ocorrencias || 1;
      return {
        mes: d.mes,
        dia: nomesDias[d.dia],
        indice: d.dia,
        faturamento: d.faturamento,
        valorBruto: d.bruto,
        acrescimos: d.acrescimos,
        descontos: d.descontos,
        pedidos,
        ticketMedio: pedidos > 0 ? d.faturamento / pedidos : 0,
        percentual: faturamentoTotal > 0 ? (d.faturamento / faturamentoTotal) * 100 : 0,
        ocorrencias,
        faturamentoMedioPorOcorrencia: d.faturamento / ocorrencias,
        pedidosMediosPorOcorrencia: pedidos / ocorrencias,
        ...finalizarRentabilidade(d.rentabilidade),
      };
    });

  return {
    porDiaSemana,
    porMesDiaSemana,
    porQuinzena,
  };
}

/** Agrega a evolução cronológica usando exclusivamente a data de emissão da NF. */
export function analiseEvolucaoVendas(
  vendas: VendaProduto[],
  /** Quando informado, completa dias/meses sem venda com zero (sazonalidade precisa do vazio). */
  periodo?: { inicial: string; final: string },
  /** Fator de embalagem por venda (ver `criarResolverFatores`). */
  fatorDe?: (venda: VendaProduto) => number | null,
): RelatorioEvolucaoVendas {
  type AcumuladorEvolucao = {
    faturamento: number;
    valorBruto: number;
    acrescimos: number;
    descontos: number;
    notas: Set<string>;
    rentabilidade: AcumuladorRentabilidade;
  };
  const diario = new Map<string, AcumuladorEvolucao>();
  const mensal = new Map<string, AcumuladorEvolucao>();
  let faturamentoComData = 0;

  for (const venda of vendas) {
    const data = extrairDataInfo(venda.nf_dt_emissao);
    if (!data) continue;

    const chaveDia = `${data.ano}-${String(data.mes).padStart(2, "0")}-${String(data.dia).padStart(2, "0")}`;
    const chaveMes = `${data.ano}-${String(data.mes).padStart(2, "0")}`;
    const total = valorItem(venda);
    const desconto = paraNumero(venda.produto_vlr_desconto);
    const bruto = valorBrutoItem(venda);
    const acrescimo =
      paraNumero(venda.produto_vlr_frete) +
      paraNumero(venda.produto_vlr_seguro) +
      paraNumero(venda.produto_vlr_outros);
    const nota = chaveDaNota(venda);
    const margem = calcularMargemItem(venda, fatorDe?.(venda));
    faturamentoComData += total;

    for (const [chave, mapa] of [[chaveDia, diario], [chaveMes, mensal]] as const) {
      const atual = mapa.get(chave) ?? {
        faturamento: 0,
        valorBruto: 0,
        acrescimos: 0,
        descontos: 0,
        notas: new Set<string>(),
        rentabilidade: novoAcumuladorRentabilidade(),
      };
      atual.faturamento += total;
      atual.valorBruto += bruto;
      atual.acrescimos += acrescimo;
      atual.descontos += desconto;
      atual.notas.add(nota);
      acumularMargemCalculada(atual.rentabilidade, margem);
      mapa.set(chave, atual);
    }
  }

  const montar = (mapa: Map<string, AcumuladorEvolucao>) =>
    [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([periodo, dados]) => ({
      periodo,
      faturamento: dados.faturamento,
      valorBruto: dados.valorBruto,
      acrescimos: dados.acrescimos,
      pedidos: dados.notas.size,
      ticketMedio: dados.notas.size > 0 ? dados.faturamento / dados.notas.size : 0,
      descontos: dados.descontos,
      percentual: faturamentoComData > 0 ? (dados.faturamento / faturamentoComData) * 100 : 0,
      ...finalizarRentabilidade(dados.rentabilidade),
    }));

  const resultado: RelatorioEvolucaoVendas = { diario: montar(diario), mensal: montar(mensal) };
  if (!periodo) return resultado;

  const itemZerado = (chave: string): ItemEvolucaoVendas => ({
    periodo: chave,
    faturamento: 0,
    valorBruto: 0,
    acrescimos: 0,
    pedidos: 0,
    ticketMedio: 0,
    descontos: 0,
    percentual: 0,
    ...finalizarRentabilidade(novoAcumuladorRentabilidade()),
  });

  const porChave = (itens: ItemEvolucaoVendas[]) => new Map(itens.map((item) => [item.periodo, item]));

  const diarioPorChave = porChave(resultado.diario);
  const diarioCompleto: ItemEvolucaoVendas[] = [];
  const [anoI, mesI, diaI] = periodo.inicial.split("-").map(Number);
  const [anoF, mesF, diaF] = periodo.final.split("-").map(Number);
  const cursor = new Date(Date.UTC(anoI, mesI - 1, diaI));
  const limite = new Date(Date.UTC(anoF, mesF - 1, diaF));
  while (cursor <= limite) {
    const chave = cursor.toISOString().slice(0, 10);
    diarioCompleto.push(diarioPorChave.get(chave) ?? itemZerado(chave));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const mensalPorChave = porChave(resultado.mensal);
  const mensalCompleto: ItemEvolucaoVendas[] = [];
  const mesCursor = new Date(Date.UTC(anoI, mesI - 1, 1));
  const mesLimite = new Date(Date.UTC(anoF, mesF - 1, 1));
  while (mesCursor <= mesLimite) {
    const chave = mesCursor.toISOString().slice(0, 7);
    mensalCompleto.push(mensalPorChave.get(chave) ?? itemZerado(chave));
    mesCursor.setUTCMonth(mesCursor.getUTCMonth() + 1);
  }

  return { diario: diarioCompleto, mensal: mensalCompleto };
}

/** Produto consolidado dentro de cliente ou vendedor, para leitura de mix comercial. */
export function analiseProdutosPorDimensao(
  vendas: VendaProduto[],
  dimensao: "cliente" | "vendedor",
): ItemProdutoPorDimensao[] {
  const mapa = new Map<
    string,
    Omit<ItemProdutoPorDimensao, keyof IndicadoresRentabilidade> & {
      notas: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();

  for (const venda of vendas) {
    const nomeDimensao = dimensao === "cliente"
      ? venda.cliente_nome?.trim() || "Cliente não identificado"
      : venda.vendedor_nome?.trim() || "Sem vendedor";
    const produtoId = normalizarCodigoProduto(venda.produto_id);
    const produto = venda.produto_descricao?.trim() || "Produto sem descrição";
    const chave = `${nomeDimensao}\u0000${produtoId}`;
    const atual = mapa.get(chave) ?? {
      dimensao: nomeDimensao,
      produtoId,
      codigoReferencia: venda.produto_codigo_auxiliar?.trim() || "",
      produto,
      departamento: venda.produto_departamento?.trim() || "Sem departamento",
      un: venda.produto_un?.trim() || "UN",
      quantidade: 0,
      pedidos: 0,
      descontos: 0,
      faturamento: 0,
      notas: new Set<string>(),
      rentabilidade: novoAcumuladorRentabilidade(),
    };

    atual.quantidade += paraNumero(venda.produto_qtde);
    atual.descontos += paraNumero(venda.produto_vlr_desconto);
    atual.faturamento += valorItem(venda);
    atual.notas.add(chaveDaNota(venda));
    acumularRentabilidade(atual.rentabilidade, venda);
    mapa.set(chave, atual);
  }

  return [...mapa.values()]
    .map(({ notas, rentabilidade, ...item }) => ({
      ...item,
      ...finalizarRentabilidade(rentabilidade),
      pedidos: notas.size,
    }))
    .sort((a, b) => b.faturamento - a.faturamento);
}

export function analiseGeografica(vendas: VendaProduto[]): ItemGeograficoAnalise[] {
  const pracaMap = new Map<
    string,
    {
      cidade: string;
      uf: string;
      faturamento: number;
      frete: number;
      notas: Set<string>;
      clientes: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const cidade = venda.cliente_cidade?.trim() || "Não informada";
    const uf = venda.cliente_uf?.trim() || "—";
    const chave = `${cidade}|${uf}`;
    const total = valorItem(venda);
    const freteItem = paraNumero(venda.produto_vlr_frete);
    const chaveNota = chaveDaNota(venda);
    const cliente = venda.cliente_nome?.trim().toUpperCase();

    faturamentoTotal += total;

    let praca = pracaMap.get(chave);
    if (!praca) {
      praca = {
        cidade,
        uf,
        faturamento: 0,
        frete: 0,
        notas: new Set(),
        clientes: new Set(),
        rentabilidade: novoAcumuladorRentabilidade(),
      };
      pracaMap.set(chave, praca);
    }

    praca.faturamento += total;
    praca.frete += freteItem;
    praca.notas.add(chaveNota);
    acumularRentabilidade(praca.rentabilidade, venda);
    if (cliente && !isClienteConsumidorGenerico(cliente)) {
      praca.clientes.add(identidadeCliente(venda));
    }
  }

  return [...pracaMap.values()]
    .map((p) => ({
      cidade: p.cidade,
      uf: p.uf,
      documentos: [...p.notas],
      faturamento: p.faturamento,
      frete: p.frete,
      percentual: faturamentoTotal > 0 ? (p.faturamento / faturamentoTotal) * 100 : 0,
      pedidos: p.notas.size,
      clientes: p.clientes.size,
      ticketMedio: p.notas.size > 0 ? p.faturamento / p.notas.size : 0,
      ...finalizarRentabilidade(p.rentabilidade),
    }))
    .sort((a, b) => b.faturamento - a.faturamento);
}

export function analiseFinanceira(vendas: VendaProduto[]): {
  formasPagamento: ItemFinanceiroAnalise[];
  modelosDocumento: ItemFinanceiroAnalise[];
} {
  type AcumuladoFinanceiro = {
    faturamento: number;
    desconto: number;
    notas: Set<string>;
    rentabilidade: AcumuladorRentabilidade;
  };
  const fpMap = new Map<string, AcumuladoFinanceiro>();
  const modMap = new Map<string, AcumuladoFinanceiro>();

  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const fp = venda.nf_forma_pagto?.trim() || "Não informado";
    const mod = venda.nf_modelo?.trim() ? `Modelo ${venda.nf_modelo.trim()}` : "Não informado";
    const total = valorItem(venda);
    const chaveNota = chaveDaNota(venda);

    faturamentoTotal += total;

    let atualFp = fpMap.get(fp);
    if (!atualFp) {
      atualFp = { faturamento: 0, desconto: 0, notas: new Set(), rentabilidade: novoAcumuladorRentabilidade() };
      fpMap.set(fp, atualFp);
    }
    atualFp.faturamento += total;
    atualFp.desconto += paraNumero(venda.produto_vlr_desconto);
    atualFp.notas.add(chaveNota);
    acumularRentabilidade(atualFp.rentabilidade, venda);

    let atualMod = modMap.get(mod);
    if (!atualMod) {
      atualMod = { faturamento: 0, desconto: 0, notas: new Set(), rentabilidade: novoAcumuladorRentabilidade() };
      modMap.set(mod, atualMod);
    }
    atualMod.faturamento += total;
    atualMod.desconto += paraNumero(venda.produto_vlr_desconto);
    atualMod.notas.add(chaveNota);
    acumularRentabilidade(atualMod.rentabilidade, venda);
  }

  const formasPagamento = [...fpMap.entries()]
    .map(([nome, dados]) => ({
      nome,
      total: dados.faturamento,
      percentual: faturamentoTotal > 0 ? (dados.faturamento / faturamentoTotal) * 100 : 0,
      pedidos: dados.notas.size,
      ticketMedio: dados.notas.size > 0 ? dados.faturamento / dados.notas.size : 0,
      descontoConcedido: dados.desconto,
      taxaDesconto: calcularPercentual(dados.desconto, dados.faturamento + dados.desconto),
      ...finalizarRentabilidade(dados.rentabilidade),
    }))
    .sort((a, b) => b.total - a.total);

  const modelosDocumento = [...modMap.entries()]
    .map(([nome, dados]) => ({
      nome,
      total: dados.faturamento,
      percentual: faturamentoTotal > 0 ? (dados.faturamento / faturamentoTotal) * 100 : 0,
      pedidos: dados.notas.size,
      ticketMedio: dados.notas.size > 0 ? dados.faturamento / dados.notas.size : 0,
      descontoConcedido: dados.desconto,
      taxaDesconto: calcularPercentual(dados.desconto, dados.faturamento + dados.desconto),
      ...finalizarRentabilidade(dados.rentabilidade),
    }))
    .sort((a, b) => b.total - a.total);

  return { formasPagamento, modelosDocumento };
}

export function calcularPeriodoAnterior(
  dtInicialInput: string,
  dtFinalInput: string,
): { inicial: string; final: string } {
  const ini = parseDataInput(dtInicialInput);
  const fim = parseDataInput(dtFinalInput);

  const diffMs = fim.getTime() - ini.getTime();
  const duracaoDias = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);

  const fimAnterior = new Date(ini.getTime() - 24 * 60 * 60 * 1000);
  const iniAnterior = new Date(fimAnterior.getTime() - (duracaoDias - 1) * 24 * 60 * 60 * 1000);

  return {
    inicial: dataParaInput(iniAnterior),
    final: dataParaInput(fimAnterior),
  };
}

/** Uma agregação por recorte; a escolha da métrica não percorre novamente as vendas. */
export type DiaMetricasVendas = { data: string; faturamento: number; notas: number; itens: number; ticket: number };

export function agregarMetricasDiarias(vendas: readonly VendaProduto[]): DiaMetricasVendas[] {
  const dias = new Map<string, { faturamento: number; notas: Set<string>; itens: number }>();
  for (const venda of vendas) {
    const info = extrairDataInfo(venda.nf_dt_emissao);
    if (!info) continue;
    const data = [String(info.ano).padStart(4, "0"), String(info.mes).padStart(2, "0"), String(info.dia).padStart(2, "0")].join("-");
    let dia = dias.get(data);
    if (!dia) {
      dia = { faturamento: 0, notas: new Set<string>(), itens: 0 };
      dias.set(data, dia);
    }
    dia.faturamento += valorItem(venda);
    dia.notas.add(chaveDaNota(venda));
    dia.itens += paraNumero(venda.produto_qtde);
  }
  return [...dias].map(([data, dia]) => ({
    data, faturamento: dia.faturamento, notas: dia.notas.size, itens: dia.itens,
    ticket: dia.notas.size > 0 ? dia.faturamento / dia.notas.size : 0,
  })).sort((a, b) => dataParaOrdem(a.data) - dataParaOrdem(b.data));
}

export function selecionarMetricaDiaria(
  dias: readonly DiaMetricasVendas[],
  metrica: MetricaDeVendas,
  periodo?: Periodo,
): PontoFaturamento[] {
  const pontos = dias.map(dia => ({ data: dia.data, rotulo: dia.data, total: dia[metrica] }));
  if (!periodo) return pontos;
  const agregados = new Map(pontos.map(ponto => [ponto.data, ponto.total]));
  const completos: PontoFaturamento[] = [];
  const cursor = new Date(`${periodo.inicial}T00:00:00Z`);
  const fim = new Date(`${periodo.final}T00:00:00Z`);
  while (cursor <= fim) {
    const data = cursor.toISOString().slice(0, 10);
    completos.push({ data, rotulo: data, total: agregados.get(data) ?? 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return completos;
}

export function compararMetricasDiarias(
  atuais: readonly DiaMetricasVendas[],
  anteriores: readonly DiaMetricasVendas[],
  metrica: MetricaDeVendas,
  periodoAtual?: Periodo,
  periodoAnterior?: Periodo,
): PontoFaturamento[] {
  const pontosAtuais = selecionarMetricaDiaria(atuais, metrica, periodoAtual);
  const pontosAnteriores = selecionarMetricaDiaria(anteriores, metrica, periodoAnterior);
  const paraTimestamp = (data: string) => {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(data)
      ? data
      : data.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
    const timestamp = Date.parse(`${iso}T00:00:00Z`);
    return Number.isFinite(timestamp) ? timestamp : null;
  };
  const inicioAtual = pontosAtuais.map((p) => paraTimestamp(p.data)).find((data) => data !== null);
  const inicioAnterior = pontosAnteriores.map((p) => paraTimestamp(p.data)).find((data) => data !== null);
  const anterioresPorDiaRelativo = new Map<number, number>();
  if (inicioAnterior != null) {
    for (const ponto of pontosAnteriores) {
      const data = paraTimestamp(ponto.data);
      if (data !== null) anterioresPorDiaRelativo.set((data - inicioAnterior) / 86_400_000, ponto.total);
    }
  }

  return pontosAtuais.map((pt) => {
    const dataAtual = paraTimestamp(pt.data);
    const diaRelativo = dataAtual !== null && inicioAtual != null
      ? (dataAtual - inicioAtual) / 86_400_000
      : null;
    return {
      ...pt,
      totalAnterior: diaRelativo === null ? undefined : anterioresPorDiaRelativo.get(diaRelativo),
    };
  });
}


export function dadosPorMetricaComparativa(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  metrica: MetricaDeVendas,
  periodoAtual?: Periodo,
  periodoAnterior?: Periodo,
): PontoFaturamento[] {
  return compararMetricasDiarias(agregarMetricasDiarias(vendasAtuais), agregarMetricasDiarias(vendasAnteriores), metrica, periodoAtual, periodoAnterior);
}

export function dadosPorMetrica(vendas: VendaProduto[], metrica: MetricaDeVendas): PontoFaturamento[] {
  return selecionarMetricaDiaria(agregarMetricasDiarias(vendas), metrica);
}

export function calcularDestaques(
  vendas: VendaProduto[],
  resumo: ResumoVendas,
): DestaquesPeriodo {
  if (!vendas.length) return {};

  const faturamentoPorDiaMap = new Map<string, { total: number; pedidos: Set<string> }>();
  let maiorVenda: { cliente: string; numero: string; total: number } | undefined;

  const notasAgrupadas = agruparVendasPorNota(vendas);
  if (notasAgrupadas.length > 0) {
    const topNota = notasAgrupadas.reduce((maior, nota) => nota.total > maior.total ? nota : maior);
    if (topNota) {
      maiorVenda = {
        cliente: topNota.cliente,
        numero: topNota.numero,
        total: topNota.total,
      };
    }
  }

  for (const venda of vendas) {
    const data = venda.nf_dt_emissao || "Sem data";
    const total = valorItem(venda);
    const diaInfo = faturamentoPorDiaMap.get(data) ?? { total: 0, pedidos: new Set() };
    diaInfo.total += total;
    diaInfo.pedidos.add(chaveDaNota(venda));
    faturamentoPorDiaMap.set(data, diaInfo);
  }

  let melhorDia: { data: string; total: number; pedidos: number } | undefined;
  for (const [data, info] of faturamentoPorDiaMap.entries()) {
    if (!melhorDia || info.total > melhorDia.total) {
      melhorDia = {
        data,
        total: info.total,
        pedidos: info.pedidos.size,
      };
    }
  }

  const topVendedor = resumo.porVendedor[0]
    ? {
        nome: resumo.porVendedor[0].nome,
        total: resumo.porVendedor[0].total,
        percentual: resumo.porVendedor[0].percentual,
      }
    : undefined;

  const topDepartamento = resumo.porDepartamento[0]
    ? {
        nome: resumo.porDepartamento[0].nome,
        total: resumo.porDepartamento[0].total,
        percentual: resumo.porDepartamento[0].percentual,
      }
    : undefined;

  return {
    melhorDia,
    maiorVenda,
    topVendedor,
    topDepartamento,
    topPagamento: resumo.porFormaPagamento[0]?.total > 0 ? resumo.porFormaPagamento[0] : undefined,
  };
}

function somar(
  totais: Map<string, number>,
  chave: string | null | undefined,
  valor: number,
  fallback: string,
) {
  const nome = chave?.trim() || fallback;
  totais.set(nome, (totais.get(nome) ?? 0) + valor);
}

function rankear(
  totais: Map<string, number>,
  faturamento: number,
): ItemRankeado[] {
  return [...totais.entries()]
    .map(([nome, total]) => ({
      nome,
      total,
      percentual: faturamento ? (total / faturamento) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function dataInputParaSyspro(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function dataParaOrdem(data: string): number {
  const info = extrairDataInfo(data);
  if (!info) return 0;
  return Date.UTC(info.ano, info.mes - 1, info.dia);
}

export function formatarDataInputParaBR(dataInput: string): string {
  if (!dataInput) return "";
  const parts = dataInput.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dataInput;
}

export function parseDataInput(data: string): Date {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

export function dataParaInput(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// ==========================================
// Comparativos de período e concentração
// (métricas padrão de gestão comercial)
// ==========================================

export interface VariacoesPeriodoVendas {
  /** Tem dados do período anterior para comparar */
  temAnterior: boolean;
  faturamento: VariacaoMetrica;
  notas: VariacaoMetrica;
  ticketMedio: VariacaoMetrica;
  clientes: VariacaoMetrica;
  quantidadeItens: VariacaoMetrica;
  lucroBruto: VariacaoMetrica;
  margemBruta: VariacaoMetrica;
  coberturaCustoAtual: number;
  coberturaCustoAnterior: number;
}

/** Variação das métricas principais entre o período atual e o período anterior equivalente. */
export function calcularVariacoesPeriodo(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
): VariacoesPeriodoVendas {
  return compararResumosVendas(resumoVendas(vendasAtuais), resumoVendas(vendasAnteriores), vendasAnteriores.length > 0);
}

export function compararResumosVendas(atual: ResumoVendas, anterior: ResumoVendas, temAnterior: boolean): VariacoesPeriodoVendas {
  return {
    temAnterior,
    faturamento: calcularVariacao(atual.faturamento, anterior.faturamento),
    notas: calcularVariacao(atual.notas, anterior.notas),
    ticketMedio: calcularVariacao(atual.ticketMedio, anterior.ticketMedio),
    clientes: calcularVariacao(
      atual.clientesIdentificados,
      anterior.clientesIdentificados,
    ),
    quantidadeItens: calcularVariacao(atual.quantidadeItens, anterior.quantidadeItens),
    lucroBruto: calcularVariacao(atual.lucroBruto, anterior.lucroBruto),
    margemBruta: calcularVariacao(atual.margemBruta, anterior.margemBruta),
    coberturaCustoAtual: atual.coberturaCusto,
    coberturaCustoAnterior: anterior.coberturaCusto,
  };
}

export interface ConcentracaoTop {
  topN: number;
  itensNoTop: number;
  faturamentoTop: number;
  faturamentoTotal: number;
  percentualTop: number;
}

/**
 * Soma do faturamento dos N maiores itens de um ranking já calculado
 * (clientes, produtos, departamentos...). Quanto maior o % no Top 10,
 * maior a dependência da receita em poucos itens.
 */
export function concentracaoTopN<T extends { faturamento: number }>(
  itens: T[],
  topN: number,
  faturamentoTotal?: number,
): ConcentracaoTop {
  const ordenados = [...itens].sort((a, b) => b.faturamento - a.faturamento);
  const top = ordenados.slice(0, topN);
  const faturamentoTop = top.reduce((soma, item) => soma + item.faturamento, 0);
  const total = faturamentoTotal ?? itens.reduce((soma, item) => soma + item.faturamento, 0);
  return {
    topN,
    itensNoTop: top.length,
    faturamentoTop,
    faturamentoTotal: total,
    percentualTop: total > 0 ? (faturamentoTop / total) * 100 : 0,
  };
}

export interface ClientesNovosRecorrentes {
  /** Clientes ativos no período atual (exclui consumidor/balcão genérico) */
  ativosAtual: number;
  /** Clientes presentes apenas no período atual frente à janela comparada; não comprova aquisição */
  novos: number;
  /** Clientes que compraram nos dois períodos */
  recorrentes: number;
  /** Clientes do período anterior que não compraram no atual (inatividade) */
  inativos: number;
  /** Faturamento atual vindo de clientes novos */
  receitaNovos: number;
  /** Faturamento atual vindo de clientes recorrentes */
  receitaRecorrentes: number;
  /** % do faturamento (clientes cadastrados) vindo de recorrentes */
  percentualReceitaRecorrentes: number;
}

/** Chave canônica de cliente (ignora consumidor genérico de balcão). */
function chaveClienteCadastrado(nome: string | null | undefined): string | null {
  if (!nome) return null;
  const chave = nome.trim().toUpperCase();
  if (isClienteConsumidorGenerico(chave)) return null;
  return chave;
}

/**
 * Separa a base do período atual entre clientes presentes só no atual e
 * recorrentes nas duas janelas. "Só no atual" não comprova aquisição, pois
 * a comparação não consulta todo o histórico. Clientes de balcão
 * (CONSUMIDOR etc.) ficam de fora por não representarem um cadastro.
 */
export function analiseClientesNovosRecorrentes(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
): ClientesNovosRecorrentes {
  const baseAnterior = new Set<string>();
  let receitaAnterior = 0;
  for (const venda of vendasAnteriores) {
    const chave = chaveClienteCadastrado(venda.cliente_nome);
    if (!chave) continue;
    baseAnterior.add(chave);
    receitaAnterior += valorItem(venda);
  }

  const ativosAtual = new Set<string>();
  const novos = new Set<string>();
  const recorrentes = new Set<string>();
  let receitaNovos = 0;
  let receitaRecorrentes = 0;

  for (const venda of vendasAtuais) {
    const chave = chaveClienteCadastrado(venda.cliente_nome);
    if (!chave) continue;
    ativosAtual.add(chave);
    const totalItem = valorItem(venda);
    if (baseAnterior.has(chave)) {
      recorrentes.add(chave);
      receitaRecorrentes += totalItem;
    } else {
      novos.add(chave);
      receitaNovos += totalItem;
    }
  }

  let inativos = 0;
  if (vendasAnteriores.length > 0) {
    for (const chave of baseAnterior) {
      if (!ativosAtual.has(chave)) inativos++;
    }
  }

  const receitaCadastrados = receitaNovos + receitaRecorrentes;

  return {
    ativosAtual: ativosAtual.size,
    novos: novos.size,
    recorrentes: recorrentes.size,
    inativos: receitaAnterior > 0 ? inativos : 0,
    receitaNovos,
    receitaRecorrentes,
    percentualReceitaRecorrentes:
      receitaCadastrados > 0 ? (receitaRecorrentes / receitaCadastrados) * 100 : 0,
  };
}

export interface CrescimentoProduto {
  id: string;
  produto: string;
  totalAtual: number;
  totalAnterior: number;
  variacao: VariacaoMetrica;
}

export type DimensaoContribuicao =
  | "cliente"
  | "produto"
  | "vendedor"
  | "departamento"
  | "cidade";

export interface ItemContribuicaoVariacao {
  chave: string;
  nome: string;
  atual: number;
  anterior: number;
  diferenca: number;
  variacao: VariacaoMetrica;
}

export interface DiagnosticoContribuicao {
  variacaoTotal: number;
  crescimento: ItemContribuicaoVariacao[];
  queda: ItemContribuicaoVariacao[];
}

function dimensaoReceita(
  venda: VendaProduto,
  dimensao: DimensaoContribuicao,
): { chave: string; nome: string } | null {
  if (dimensao === "cliente") {
    const nome = venda.cliente_nome?.trim();
    if (!nome || isClienteConsumidorGenerico(nome)) return null;
    const chave = nome.toUpperCase();
    return { chave, nome };
  }
  if (dimensao === "produto") {
    const id = String(venda.produto_id ?? "").trim() || "SEM-COD";
    const nome = venda.produto_descricao?.trim() || "Produto não identificado";
    return { chave: `${id}|${nome}`, nome: `${id} · ${nome}` };
  }
  if (dimensao === "vendedor") {
    const nome = venda.vendedor_nome?.trim() || "Sem vendedor";
    return { chave: nome.toUpperCase(), nome };
  }
  if (dimensao === "departamento") {
    const nome = venda.produto_departamento?.trim() || "Sem departamento";
    return { chave: nome.toUpperCase(), nome };
  }
  const cidade = venda.cliente_cidade?.trim() || "Não informada";
  const uf = venda.cliente_uf?.trim().toUpperCase() || "—";
  return { chave: `${cidade.toUpperCase()}|${uf}`, nome: `${cidade} / ${uf}` };
}

function receitaPorDimensao(
  vendas: VendaProduto[],
  dimensao: DimensaoContribuicao,
): Map<string, { nome: string; total: number }> {
  const mapa = new Map<string, { nome: string; total: number }>();
  for (const venda of vendas) {
    const dimensaoItem = dimensaoReceita(venda, dimensao);
    if (!dimensaoItem) continue;
    const atual = mapa.get(dimensaoItem.chave) ?? {
      nome: dimensaoItem.nome,
      total: 0,
    };
    atual.total += valorItem(venda);
    mapa.set(dimensaoItem.chave, atual);
  }
  return mapa;
}

/**
 * Explica a variação total de faturamento mostrando quais dimensões
 * adicionaram ou retiraram mais receita entre os períodos comparados.
 */
export function analiseContribuicaoVariacao(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  dimensao: DimensaoContribuicao,
  limite = 5,
): DiagnosticoContribuicao {
  const atual = receitaPorDimensao(vendasAtuais, dimensao);
  const anterior = receitaPorDimensao(vendasAnteriores, dimensao);
  const chaves = new Set([...atual.keys(), ...anterior.keys()]);
  const itens: ItemContribuicaoVariacao[] = [];

  for (const chave of chaves) {
    const a = atual.get(chave);
    const b = anterior.get(chave);
    const atualTotal = a?.total ?? 0;
    const anteriorTotal = b?.total ?? 0;
    const diferenca = atualTotal - anteriorTotal;
    itens.push({
      chave,
      nome: a?.nome ?? b?.nome ?? chave,
      atual: atualTotal,
      anterior: anteriorTotal,
      diferenca,
      variacao: calcularVariacao(atualTotal, anteriorTotal),
    });
  }

  const variacaoTotal = itens.reduce((total, item) => total + item.diferenca, 0);
  return {
    variacaoTotal,
    crescimento: itens
      .filter((item) => item.diferenca > 0)
      .sort((a, b) => b.diferenca - a.diferenca)
      .slice(0, limite),
    queda: itens
      .filter((item) => item.diferenca < 0)
      .sort((a, b) => a.diferenca - b.diferenca)
      .slice(0, limite),
  };
}

export interface DiagnosticoVendedorComparativo {
  vendedor: string;
  faturamentoAtual: number;
  faturamentoAnterior: number;
  diferencaFaturamento: number;
  pedidosAtual: number;
  pedidosAnterior: number;
  ticketAtual: number;
  ticketAnterior: number;
  driver: "volume" | "ticket" | "ambos" | "misto";
  ticketEmQueda: boolean;
}

/**
 * Identifica como os vendedores que cresceram chegaram ao resultado:
 * mais pedidos, maior ticket ou ambos. Não atribui causalidade.
 */
export function analiseDriversVendedores(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
): DiagnosticoVendedorComparativo[] {
  const atual = new Map(
    analiseVendedores(vendasAtuais).map((item) => [item.nome, item]),
  );
  const anterior = new Map(
    analiseVendedores(vendasAnteriores).map((item) => [item.nome, item]),
  );

  return [...atual.entries()]
    .flatMap(([vendedor, a]) => {
      const b = anterior.get(vendedor);
      if (!b) return [];
      const diferencaFaturamento = a.faturamento - b.faturamento;
      if (diferencaFaturamento <= 0) return [];
      const pedidosSubiram = a.pedidos > b.pedidos;
      const ticketSubiu = a.ticketMedio > b.ticketMedio;
      const driver: DiagnosticoVendedorComparativo["driver"] =
        pedidosSubiram && ticketSubiu
          ? "ambos"
          : pedidosSubiram
            ? "volume"
            : ticketSubiu
              ? "ticket"
              : "misto";
      return [{
        vendedor,
        faturamentoAtual: a.faturamento,
        faturamentoAnterior: b.faturamento,
        diferencaFaturamento,
        pedidosAtual: a.pedidos,
        pedidosAnterior: b.pedidos,
        ticketAtual: a.ticketMedio,
        ticketAnterior: b.ticketMedio,
        driver,
        ticketEmQueda: a.ticketMedio < b.ticketMedio,
      }];
    })
    .sort((a, b) => b.diferencaFaturamento - a.diferencaFaturamento);
}

export interface AlertaDescontoSemRetorno {
  vendedor: string;
  taxaAtual: number;
  taxaAnterior: number;
  aumentoPp: number;
  faturamentoAtual: number;
  faturamentoAnterior: number;
  variacaoFaturamento: number;
}

/**
 * Sinaliza vendedor cuja taxa de desconto subiu pelo menos 1 p.p. sem
 * crescimento de faturamento. É um indício para investigação, não causalidade.
 */
export function analiseDescontoSemRetorno(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  limite = 5,
): AlertaDescontoSemRetorno[] {
  const atual = new Map(
    analiseDescontos(vendasAtuais).porVendedor.map((item) => [item.nome, item]),
  );
  const anterior = new Map(
    analiseDescontos(vendasAnteriores).porVendedor.map((item) => [
      item.nome,
      item,
    ]),
  );

  return [...atual.entries()]
    .flatMap(([vendedor, itemAtual]) => {
      const itemAnterior = anterior.get(vendedor);
      if (!itemAnterior) return [];
      const aumentoPp = itemAtual.taxaDesconto - itemAnterior.taxaDesconto;
      const variacaoFaturamento =
        itemAtual.faturamentoLiquido - itemAnterior.faturamentoLiquido;
      if (aumentoPp < 1 || variacaoFaturamento > 0) return [];
      return [{
        vendedor,
        taxaAtual: itemAtual.taxaDesconto,
        taxaAnterior: itemAnterior.taxaDesconto,
        aumentoPp,
        faturamentoAtual: itemAtual.faturamentoLiquido,
        faturamentoAnterior: itemAnterior.faturamentoLiquido,
        variacaoFaturamento,
      }];
    })
    .sort((a, b) => b.aumentoPp - a.aumentoPp)
    .slice(0, limite);
}

export interface QuedaParticipacaoClasseA {
  id: string;
  produto: string;
  participacaoAtual: number;
  participacaoAnterior: number;
  diferencaPp: number;
}

/** Produtos que seguem na classe A, mas perderam participação de receita. */
export function classeAPerdendoParticipacao(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  limite = 5,
): QuedaParticipacaoClasseA[] {
  return compararParticipacaoClasseA(calcularCurvaABC(vendasAtuais), calcularCurvaABC(vendasAnteriores), limite);
}

export function compararParticipacaoClasseA(atual: RelatorioCurvaABC, anterior: RelatorioCurvaABC, limite = 5): QuedaParticipacaoClasseA[] {
  const anteriorMap = new Map(
    anterior.itens.map((item) => [(item.chave ?? `${item.id}|${item.produto}`), item]),
  );

  return atual.itens
    .filter((item) => item.classe === "A")
    .flatMap((item) => {
      const ant = anteriorMap.get((item.chave ?? `${item.id}|${item.produto}`));
      if (!ant) return [];
      const diferencaPp = item.percentual - ant.percentual;
      if (diferencaPp >= 0) return [];
      return [{
        id: item.id,
        produto: item.produto,
        participacaoAtual: item.percentual,
        participacaoAnterior: ant.percentual,
        diferencaPp,
      }];
    })
    .sort((a, b) => a.diferencaPp - b.diferencaPp)
    .slice(0, limite);
}

export interface MudancaMixTop {
  topN: number;
  itensAtuais: number;
  itensMantidos: number;
  itensNovosNoTop: number;
  renovacaoPercentual: number;
}

/** Mede quanto o Top N de produtos mudou entre os períodos. */
export function mudancaMixTopProdutos(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  topN = 10,
): MudancaMixTop {
  return compararMixABC(calcularCurvaABC(vendasAtuais), calcularCurvaABC(vendasAnteriores), topN);
}

export function compararMixABC(abcAtual: RelatorioCurvaABC, abcAnterior: RelatorioCurvaABC, topN = 10): MudancaMixTop {
  const atual = abcAtual.itens.slice(0, topN);
  const anterior = abcAnterior.itens.slice(0, topN);
  const chavesAnterior = new Set(
    anterior.map((item) => (item.chave ?? `${item.id}|${item.produto}`)),
  );
  const itensMantidos = atual.filter((item) =>
    chavesAnterior.has((item.chave ?? `${item.id}|${item.produto}`)),
  ).length;
  const itensAtuais = atual.length;
  const itensNovosNoTop = Math.max(0, itensAtuais - itensMantidos);
  return {
    topN,
    itensAtuais,
    itensMantidos,
    itensNovosNoTop,
    renovacaoPercentual:
      itensAtuais > 0 ? (itensNovosNoTop / itensAtuais) * 100 : 0,
  };
}

function agregaReceitaPorProduto(vendas: VendaProduto[]): Map<string, { id: string; produto: string; total: number }> {
  const mapa = new Map<string, { id: string; produto: string; total: number }>();
  for (const venda of vendas) {
    const id = normalizarCodigoProduto(venda.produto_id);
    const produto = venda.produto_descricao?.trim() || "Produto não identificado";
    const chave = id;
    const atual = mapa.get(chave) ?? { id, produto, total: 0 };
    atual.total += valorItem(venda);
    mapa.set(chave, atual);
  }
  return mapa;
}

/**
 * Produtos presentes nos dois períodos com maior crescimento de receita
 * em R$ (período atual vs. anterior). Só considera produtos comparáveis
 * (venderam nos dois períodos) para não distorcer com lançamentos novos.
 */
export function maioresCrescimentosProdutos(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  limite = 5,
): CrescimentoProduto[] {
  const atualMap = agregaReceitaPorProduto(vendasAtuais);
  const anteriorMap = agregaReceitaPorProduto(vendasAnteriores);

  const crescimentos: CrescimentoProduto[] = [];
  for (const [chave, atual] of atualMap) {
    const anterior = anteriorMap.get(chave);
    if (!anterior || anterior.total <= 0) continue;
    crescimentos.push({
      id: atual.id,
      produto: atual.produto,
      totalAtual: atual.total,
      totalAnterior: anterior.total,
      variacao: calcularVariacao(atual.total, anterior.total),
    });
  }

  return crescimentos
    .filter((item) => item.variacao.diferenca > 0)
    .sort((a, b) => b.variacao.diferenca - a.variacao.diferenca)
    .slice(0, limite);
}

// ==========================================
// Distribuição geográfica por UF
// ==========================================

export interface ItemUFVendas extends IndicadoresRentabilidade {
  documentos?: string[];
  uf: string;
  faturamento: number;
  frete: number;
  percentual: number;
  pedidos: number;
  clientes: number;
  cidades: number;
  ticketMedio: number;
}

/** Distribuição das vendas por UF — o mesmo dado de cidades, agregado por estado. */
export function analiseUFs(vendas: VendaProduto[]): ItemUFVendas[] {
  const porUf = new Map<
    string,
    {
      uf: string;
      faturamento: number;
      frete: number;
      notas: Set<string>;
      clientes: Set<string>;
      cidades: Set<string>;
      rentabilidade: AcumuladorRentabilidade;
    }
  >();
  let faturamentoTotal = 0;

  for (const venda of vendas) {
    const total = valorItem(venda);
    const uf = venda.cliente_uf?.trim().toUpperCase() || "—";
    faturamentoTotal += total;

    const atual = porUf.get(uf) ?? {
      uf,
      faturamento: 0,
      frete: 0,
      notas: new Set(),
      clientes: new Set(),
      cidades: new Set(),
      rentabilidade: novoAcumuladorRentabilidade(),
    };
    atual.faturamento += total;
    atual.frete += paraNumero(venda.produto_vlr_frete);
    atual.notas.add(chaveDaNota(venda));
    acumularRentabilidade(atual.rentabilidade, venda);
    if (
      venda.cliente_nome?.trim() &&
      !isClienteConsumidorGenerico(venda.cliente_nome)
    ) {
      atual.clientes.add(identidadeCliente(venda));
    }
    if (venda.cliente_cidade?.trim()) atual.cidades.add(venda.cliente_cidade.trim());
    porUf.set(uf, atual);
  }

  return [...porUf.values()]
    .map((dados) => {
      const pedidos = dados.notas.size;
      return {
        uf: dados.uf,
        documentos: [...dados.notas],
        faturamento: dados.faturamento,
        frete: dados.frete,
        percentual: faturamentoTotal > 0 ? (dados.faturamento / faturamentoTotal) * 100 : 0,
        pedidos,
        clientes: dados.clientes.size,
        cidades: dados.cidades.size,
        ticketMedio: pedidos > 0 ? dados.faturamento / pedidos : 0,
        ...finalizarRentabilidade(dados.rentabilidade),
      };
    })
    .sort((a, b) => b.faturamento - a.faturamento);
}
