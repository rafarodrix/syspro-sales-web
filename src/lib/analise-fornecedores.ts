import {
  calcularMargemItem,
  calcularPercentual,
  classificarCurvaABC,
  paraNumero,
} from "@/lib/metricas-negocio";
import { custoTotalLinhaSyspro } from "@/lib/custo-venda-syspro";
import { identidadeFornecedor, identidadeItem, identidadeCliente, unidadeComercial } from "./report-commercial-identity";
import type { VendaComEmpresa, VendaProduto } from "@/lib/syspro-api";
import { normalizarDataIso } from "@/lib/periodo";
import { valorItem, chaveDaNota } from "@/lib/vendas";

export type ClasseFornecedor = "A" | "B" | "C";

export interface LinhaFornecedor {
  documentos?: string[];
  faturamentoComCusto?: number;
  chave?: string;
  empresaNome?: string;
  fornecedor: string;
  classe: ClasseFornecedor;
  /** % de venda acumulado até este fornecedor (curva ABC). */
  participacaoAcumulada: number;
  valorVendido: number;
  /** Descontos concedidos nos itens do fornecedor. */
  descontos: number;
  /** Frete, seguro e outros acréscimos que entram no valor líquido. */
  acrescimos: number;
  valorLiquido: number;
  /** Custo de aquisição dos itens vendidos (custo × quantidade). */
  custoAquisicao: number | null;
  /** CMV de reposição dos itens com custo convertido válido, mesma base do lucro. */
  custoReposicao: number | null;
  /** Reposição menos aquisição somente nas linhas com os dois custos conhecidos. */
  diferencaCustosComparaveis: number | null;
  itensCustosComparaveis: number;
  /** Percentual de linhas com ambas as bases dentro deste fornecedor. */
  coberturaCustosComparaveis: number;
  lucro: number;
  /** false quando nenhum item do fornecedor tem custo informado — lucro/margem não valem. */
  temCusto: boolean;
  margem: number | null;
  itens: number;
  skus: number;
  clientes: number;
  participacao: number;
}

export interface ResumoFornecedores {
  vendaTotal: number;
  fornecedoresAtivos: number;
  participacaoTop5: number;
  concentracaoHhi: number;
  margemGeral: number | null;
  diferencaCustosComparaveis: number | null;
  itensCustosComparaveis: number;
  totalLinhas: number;
  coberturaCustosComparaveis: number;
  /** Itens sem fornecedor no retorno (base antiga do SysproServer). */
  itensSemFornecedor: number;
}

const SEM_FORNECEDOR = "Sem fornecedor informado";

/** Índice Herfindahl-Hirschman (0–10.000): >2.500 indica concentração alta. */
export function concentracaoHhi(participacoes: number[]): number {
  return Math.round(participacoes.reduce((total, valor) => total + valor * valor, 0));
}

export function rotuloConcentracao(hhi: number): "Concentrada" | "Moderada" | "Pulverizada" {
  if (hhi >= 2500) return "Concentrada";
  if (hhi >= 1500) return "Moderada";
  return "Pulverizada";
}

/**
 * Consolida as vendas por fornecedor do produto. O fornecedor vem da própria
 * venda (campo `fornecedor_nome` da rota produto/venda); itens de bases que
 * ainda não devolvem o campo são agrupados em "Sem fornecedor informado" e não
 * entram na conta de concentração.
 */
export function analisarFornecedores(vendas: VendaProduto[]): {
  linhas: LinhaFornecedor[];
  resumo: ResumoFornecedores;
} {
  const mapa = new Map<
    string,
    {
      valorVendido: number;
      descontos: number;
      acrescimos: number;
      valorLiquido: number;
      custoAquisicao: number | null;
      custoReposicao: number | null;
      diferencaCustosComparaveis: number | null;
      itensCustosComparaveis: number;
      lucro: number;
      itensComCusto: number;
      faturamentoComCusto: number;
      documentos: Set<string>;
      itens: number;
      skus: Set<string>;
      clientes: Set<string>;
    }
  >();

  const nomesExibicao = new Map<string, string>();
  const empresasExibicao = new Map<string, string>();

  for (const venda of vendas) {
    const nomeOriginal = String(venda.fornecedor_nome ?? "").replace(/\s+/g, " ").trim();
    // Agrupa sem diferenciar maiúsculas/minúsculas; mostra o primeiro nome visto.
    const nome = identidadeFornecedor(venda);
    empresasExibicao.set(nome, (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda));
    if (!nomesExibicao.has(nome)) nomesExibicao.set(nome, nomeOriginal || SEM_FORNECEDOR);
    const atual = mapa.get(nome) ?? {
      valorVendido: 0,
      descontos: 0,
      acrescimos: 0,
      valorLiquido: 0,
      custoAquisicao: null,
      custoReposicao: null,
      diferencaCustosComparaveis: null,
      itensCustosComparaveis: 0,
      lucro: 0,
      itensComCusto: 0,
      faturamentoComCusto: 0,
      documentos: new Set<string>(),
      itens: 0,
      skus: new Set<string>(),
      clientes: new Set<string>(),
    };

    const bruto = paraNumero(venda.produto_vlr_total_item);
    const liquido = valorItem(venda);
    const margem = calcularMargemItem(venda);

    atual.valorVendido += bruto;
    atual.valorLiquido += liquido;
    atual.descontos += paraNumero(venda.produto_vlr_desconto);
    atual.lucro += margem.lucro ?? 0;
    const custoAquisicaoLinha = custoTotalLinhaSyspro(venda, "aquisicao");
    if (custoAquisicaoLinha !== null) atual.custoAquisicao = (atual.custoAquisicao ?? 0) + custoAquisicaoLinha;
    if (margem.custoTotal !== null) atual.custoReposicao = (atual.custoReposicao ?? 0) + margem.custoTotal;
    if (custoAquisicaoLinha !== null && margem.custoTotal !== null) {
      atual.diferencaCustosComparaveis = (atual.diferencaCustosComparaveis ?? 0) + margem.custoTotal - custoAquisicaoLinha;
      atual.itensCustosComparaveis += 1;
    }
    if (margem.lucro !== null) { atual.itensComCusto += 1; atual.faturamentoComCusto += margem.receita; }
    atual.documentos.add(chaveDaNota(venda));
    atual.itens += 1;
    atual.skus.add(identidadeItem(venda));
    atual.clientes.add(identidadeCliente(venda));
    mapa.set(nome, atual);
  }

  for (const dados of mapa.values()) {
    // Fecha a conta exibida: bruto − descontos + acréscimos = líquido.
    dados.acrescimos = dados.valorLiquido - dados.valorVendido + dados.descontos;
  }

  const vendaTotal = [...mapa.values()].reduce((total, item) => total + item.valorLiquido, 0);
  const linhas: LinhaFornecedor[] = [...mapa.entries()]
    .map(([chave, dados]) => ({
      chave,
      empresaNome: empresasExibicao.get(chave),
      fornecedor: nomesExibicao.get(chave) ?? chave,
      classe: "C" as ClasseFornecedor,
      participacaoAcumulada: 0,
      valorVendido: dados.valorVendido,
      descontos: dados.descontos,
      acrescimos: dados.acrescimos,
      valorLiquido: dados.valorLiquido,
      custoAquisicao: dados.custoAquisicao,
      custoReposicao: dados.custoReposicao,
      diferencaCustosComparaveis: dados.diferencaCustosComparaveis,
      itensCustosComparaveis: dados.itensCustosComparaveis,
      coberturaCustosComparaveis: dados.itens > 0 ? dados.itensCustosComparaveis / dados.itens * 100 : 0,
      lucro: dados.lucro,
      documentos: [...dados.documentos],
      faturamentoComCusto: dados.faturamentoComCusto,
      temCusto: dados.itensComCusto > 0,
      margem:
        dados.itensComCusto > 0 && dados.faturamentoComCusto > 0
          ? (dados.lucro / dados.faturamentoComCusto) * 100
          : null,
      itens: dados.itens,
      skus: dados.skus.size,
      clientes: dados.clientes.size,
      participacao: calcularPercentual(dados.valorLiquido, vendaTotal),
    }))
    .sort((a, b) => b.valorLiquido - a.valorLiquido);

  // Curva ABC de fornecedores: A até 80% da venda, B até 95%, C o restante.
  let acumulado = 0;
  for (const linha of linhas) {
    const semFornecedor = linha.fornecedor.toUpperCase() === SEM_FORNECEDOR.toUpperCase();
    if (semFornecedor) {
      linha.classe = "C";
      linha.participacaoAcumulada = 100;
      continue;
    }
    // Mesma regra da curva ABC de produtos: a classe considera o acumulado
    // ANTES do item (o item que cruza a faixa ainda pertence à faixa anterior).
    linha.classe = classificarCurvaABC(acumulado);
    acumulado += linha.participacao;
    linha.participacaoAcumulada = Math.min(100, acumulado);
  }

  const comFornecedor = linhas.filter((linha) => linha.fornecedor.toUpperCase() !== SEM_FORNECEDOR.toUpperCase());
  const itensSemFornecedor = linhas.filter(linha => linha.fornecedor.toUpperCase() === SEM_FORNECEDOR.toUpperCase()).reduce((s,l)=>s+l.itens,0);
  const receitaCoberta = linhas.reduce((s,l)=>s+(l.faturamentoComCusto??0),0);
  const lucroGeral = linhas.reduce((total, linha) => total + linha.lucro, 0);

  return {
    linhas,
    resumo: {
      vendaTotal,
      fornecedoresAtivos: comFornecedor.length,
      participacaoTop5: comFornecedor.slice(0, 5).reduce((total, linha) => total + linha.participacao, 0),
      concentracaoHhi: concentracaoHhi(comFornecedor.map((linha) => linha.participacao)),
      margemGeral: receitaCoberta > 0 ? (lucroGeral / receitaCoberta) * 100 : null,
      diferencaCustosComparaveis: linhas.some(linha => linha.itensCustosComparaveis > 0)
        ? linhas.reduce((total, linha) => total + (linha.diferencaCustosComparaveis ?? 0), 0) : null,
      itensCustosComparaveis: linhas.reduce((total, linha) => total + linha.itensCustosComparaveis, 0),
      totalLinhas: vendas.length,
      coberturaCustosComparaveis: vendas.length ? linhas.reduce((total, linha) => total + linha.itensCustosComparaveis, 0) / vendas.length * 100 : 0,
      itensSemFornecedor,
    },
  };
}

export interface EvolucaoFornecedor {
  fornecedor: string;
  /** Valor por mês, na ordem de `meses`. */
  valores: number[];
}

/** Série mensal dos principais fornecedores, para ver quem ganha/perde espaço. */
export function evolucaoFornecedores(
  vendas: VendaProduto[],
  limite = 5,
): { meses: string[]; series: EvolucaoFornecedor[] } {
  const porMes = new Map<string, Map<string, number>>();
  const totalPorFornecedor = new Map<string, number>();

  for (const venda of vendas) {
    const mes = normalizarDataIso(venda.nf_dt_emissao)?.slice(0, 7);
    if (!mes) continue;
    const fornecedor = String(venda.fornecedor_nome ?? "").replace(/\s+/g, " ").trim();
    if (!fornecedor) continue;
    const valor = valorItem(venda);

    const mesAtual = porMes.get(mes) ?? new Map<string, number>();
    mesAtual.set(fornecedor, (mesAtual.get(fornecedor) ?? 0) + valor);
    porMes.set(mes, mesAtual);
    totalPorFornecedor.set(fornecedor, (totalPorFornecedor.get(fornecedor) ?? 0) + valor);
  }

  const meses = [...porMes.keys()].sort();
  const top = [...totalPorFornecedor.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([fornecedor]) => fornecedor);

  return {
    meses,
    series: top.map((fornecedor) => ({
      fornecedor,
      valores: meses.map((mes) => porMes.get(mes)?.get(fornecedor) ?? 0),
    })),
  };
}

export interface ProdutoDoFornecedor {
  chave?: string;
  fornecedorNome?: string;
  empresaNome?: string;
  codigo: string;
  produto: string;
  quantidade: number;
  venda: number;
  devolvido: number;
  custoAquisicao: number | null;
  custoReposicao: number | null;
  lucro: number | null;
  faturamentoComCusto: number;
  margem: number | null;
}

/** Produtos vendidos de cada fornecedor — base do detalhamento na tela e no CSV. */
export function produtosPorFornecedor(vendas: VendaProduto[]): Map<string, ProdutoDoFornecedor[]> {
  const mapa = new Map<string, Map<string, ProdutoDoFornecedor>>();

  for (const venda of vendas) {
    const fornecedor = String(venda.fornecedor_nome ?? "").replace(/\s+/g, " ").trim() || SEM_FORNECEDOR;
    const codigo = String(venda.produto_codigo_auxiliar ?? venda.produto_id ?? "").trim() || venda.produto_descricao;
    const chaveFornecedor = identidadeFornecedor(venda);
    const chave = identidadeItem(venda);
    const produtos = mapa.get(chaveFornecedor) ?? new Map<string, ProdutoDoFornecedor>();
    const atual = produtos.get(chave) ?? {
      chave, fornecedorNome: fornecedor, empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
      codigo,
      produto: venda.produto_descricao,
      quantidade: 0,
      venda: 0,
      devolvido: 0,
      custoAquisicao: null,
      custoReposicao: null,
      lucro: null,
      faturamentoComCusto: 0,
      margem: null,
    };

    const liquido = valorItem(venda);
    const margemItem = calcularMargemItem(venda);
    atual.quantidade += paraNumero(venda.produto_qtde);
    atual.venda += liquido;
    atual.devolvido += Math.max(0, paraNumero(venda.produto_vlr_total_item) - liquido);
    if (margemItem.lucro !== null) {
      atual.lucro = (atual.lucro ?? 0) + margemItem.lucro;
      atual.faturamentoComCusto += margemItem.receita;
    }
    const aquisicao = custoTotalLinhaSyspro(venda, "aquisicao");
    if (aquisicao !== null) atual.custoAquisicao = (atual.custoAquisicao ?? 0) + aquisicao;
    if (margemItem.custoTotal !== null) atual.custoReposicao = (atual.custoReposicao ?? 0) + margemItem.custoTotal;
    produtos.set(chave, atual);
    mapa.set(chaveFornecedor, produtos);
  }

  const saida = new Map<string, ProdutoDoFornecedor[]>();
  for (const [fornecedor, produtos] of mapa) {
    saida.set(
      fornecedor,
      [...produtos.values()]
        .map((produto) => ({
          ...produto,
          margem: produto.lucro !== null && produto.faturamentoComCusto > 0 ? (produto.lucro / produto.faturamentoComCusto) * 100 : null,
        }))
        .sort((a, b) => b.venda - a.venda),
    );
  }
  return saida;
}

export interface DevolucaoPorFornecedor {
  fornecedor: string;
  vendido: number;
  devolvido: number;
  /** Devolvido ÷ vendido (%); null quando o fornecedor não vendeu no período. */
  taxa: number | null;
  itens: number;
}

/**
 * Devoluções (EDV) por fornecedor. A devolução vem do Kardex (mesma fonte da
 * aba Vendas & Margem), então o produto é ligado ao fornecedor pela venda.
 */
export function devolucoesPorFornecedor(
  itensMargem: { codigo: string; valorVendido: number; valorDevolvido: number }[],
  vendas: VendaProduto[],
): { linhas: DevolucaoPorFornecedor[]; vinculo: number; semVinculo: number } {
  const fornecedorPorCodigo = new Map<string, string>();
  for (const venda of vendas) {
    const codigo = String(venda.produto_codigo_auxiliar ?? venda.produto_id ?? "").trim().toUpperCase();
    const fornecedor = String(venda.fornecedor_nome ?? "").replace(/\s+/g, " ").trim();
    if (codigo && fornecedor) fornecedorPorCodigo.set(codigo, fornecedor);
  }

  const mapa = new Map<string, { vendido: number; devolvido: number; itens: number }>();
  let vinculo = 0;
  let semVinculo = 0;

  // Percorre TODOS os produtos: a taxa precisa do vendido inteiro do fornecedor,
  // não só do que teve devolução (senão a taxa estoura).
  for (const item of itensMargem) {
    const fornecedor = fornecedorPorCodigo.get(String(item.codigo ?? "").trim().toUpperCase());
    const chave = fornecedor ?? SEM_FORNECEDOR;
    const atual = mapa.get(chave) ?? { vendido: 0, devolvido: 0, itens: 0 };
    atual.vendido += item.valorVendido;

    if (item.valorDevolvido > 0) {
      atual.devolvido += item.valorDevolvido;
      atual.itens += 1;
      if (fornecedor) vinculo += 1;
      else semVinculo += 1;
    }
    mapa.set(chave, atual);
  }

  const linhas = [...mapa.entries()]
    .filter(([, dados]) => dados.devolvido > 0)
    .map(([fornecedor, dados]) => ({
      fornecedor,
      vendido: dados.vendido,
      devolvido: dados.devolvido,
      taxa: dados.vendido > 0 ? (dados.devolvido / dados.vendido) * 100 : null,
      itens: dados.itens,
    }))
    .sort((a, b) => b.devolvido - a.devolvido);

  return { linhas, vinculo, semVinculo };
}

export interface ItemCurvaFornecedor {
  chave: string;
  empresaNome: string;
  fornecedor: string;
  classe: ClasseFornecedor;
  skus: number;
  quantidade: number;
  faturamento: number;
  custo: number;
  lucro: number;
  percentual: number;
  percentualAcumulado: number;
  /** Valor da métrica que classificou a curva. */
  valorClassificacao: number;
}

/**
 * Curva ABC por fornecedor com a mesma métrica da curva de produtos
 * (faturamento, quantidade, lucro bruto ou custo de reposição).
 */
export function curvaAbcPorFornecedor(
  vendas: VendaProduto[],
  metrica: "faturamento" | "quantidade" | "lucro" | "custo" = "faturamento",
): {
  itens: ItemCurvaFornecedor[];
  valorTotal: number;
  totalFornecedores: number;
  concentracaoTop10: { itensNoTop: number; percentualTop: number };
  concentracaoTop20: { itensNoTop: number; percentualTop: number };
} {
  const mapa = new Map<
    string,
    { fornecedor: string; empresaNome: string; quantidade: number; faturamento: number; custo: number; lucro: number; skus: Set<string> }
  >();

  for (const venda of vendas) {
    const fornecedor = String(venda.fornecedor_nome ?? "").replace(/\s+/g, " ").trim() || SEM_FORNECEDOR;
    const chave = identidadeFornecedor(venda);
    const atual = mapa.get(chave) ?? {
      fornecedor,
      empresaNome: (venda as VendaComEmpresa).empresa_nome || venda.empresa_razao || unidadeComercial(venda),
      quantidade: 0,
      faturamento: 0,
      custo: 0,
      lucro: 0,
      skus: new Set<string>(),
    };
    const margem = calcularMargemItem(venda);
    atual.quantidade += paraNumero(venda.produto_qtde);
    atual.faturamento += valorItem(venda);
    atual.custo += margem.custoTotal ?? 0;
    atual.lucro += margem.lucro ?? 0;
    atual.skus.add(identidadeItem(venda));
    mapa.set(chave, atual);
  }

  const valorDaMetrica = (item: { faturamento: number; quantidade: number; lucro: number; custo: number }) => {
    if (metrica === "lucro") return Math.max(0, item.lucro);
    if (metrica === "quantidade") return Math.max(0, item.quantidade);
    if (metrica === "custo") return Math.max(0, item.custo);
    return Math.max(0, item.faturamento);
  };

  const ordenados = [...mapa.entries()]
    .map(([chave, dados]) => ({
      chave,
      fornecedor: dados.fornecedor,
      empresaNome: dados.empresaNome,
      skus: dados.skus.size,
      quantidade: dados.quantidade,
      faturamento: dados.faturamento,
      custo: dados.custo,
      lucro: dados.lucro,
      valorClassificacao: valorDaMetrica(dados),
    }))
    .sort((a, b) => b.valorClassificacao - a.valorClassificacao || a.chave.localeCompare(b.chave));

  const valorTotal = ordenados.reduce((total, item) => total + item.valorClassificacao, 0);
  let acumulado = 0;

  const itens: ItemCurvaFornecedor[] = ordenados.map((item) => {
    const percentual = valorTotal > 0 ? (item.valorClassificacao / valorTotal) * 100 : 0;
    const percentualAnterior = valorTotal > 0 ? (acumulado / valorTotal) * 100 : 100;
    acumulado += item.valorClassificacao;
    const percentualAcumulado = valorTotal > 0 ? (acumulado / valorTotal) * 100 : 100;
    return {
      ...item,
      percentual,
      percentualAcumulado,
      classe: classificarCurvaABC(percentualAnterior),
    };
  });

  const concentracao = (limite: number) => {
    const top = itens.slice(0, limite);
    const soma = top.reduce((total, item) => total + item.valorClassificacao, 0);
    return {
      itensNoTop: top.length,
      percentualTop: valorTotal > 0 ? (soma / valorTotal) * 100 : 0,
    };
  };

  return {
    itens,
    valorTotal,
    totalFornecedores: itens.filter(
      (item) => item.fornecedor.toUpperCase() !== SEM_FORNECEDOR.toUpperCase(),
    ).length,
    concentracaoTop10: concentracao(10),
    concentracaoTop20: concentracao(20),
  };
}
