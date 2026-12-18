import type { VendaProduto } from "./syspro-api";
import { chaveDaNota, valorItem } from "./vendas";
import { razaoObservada } from "./analytics-contract";

export const COMPOSICOES = {
  vendedores: { grupo: "Vendedor", detalhe: "Departamento", titulo: "Departamentos por vendedor", campos: ["vendedor_nome", "produto_departamento"] },
  geografico: { grupo: "UF", detalhe: "Vendedor", titulo: "Equipe por estado", campos: ["cliente_uf", "vendedor_nome"] },
  clientes: { grupo: "Cliente", detalhe: "Forma de pagamento", titulo: "Pagamentos por cliente", campos: ["cliente_nome", "nf_forma_pagto"] },
  fornecedores: { grupo: "Fornecedor", detalhe: "Departamento", titulo: "Departamentos por fornecedor", campos: ["fornecedor_nome", "produto_departamento"] },
  financeiro: { grupo: "Forma de pagamento", detalhe: "Modelo fiscal", titulo: "Modelos fiscais por forma de pagamento", campos: ["nf_forma_pagto", "nf_modelo"] },
} as const;

export type ComposicaoVendas = keyof typeof COMPOSICOES;

export function comporVendas(vendas: readonly VendaProduto[], visao: ComposicaoVendas) {
  const [campoGrupo, campoDetalhe] = COMPOSICOES[visao].campos;
  const grupos = new Map<string, { grupo: string; total: number }>();
  const linhas = new Map<string, { grupo: string; detalhe: string; faturamento: number; notas: Set<string> }>();

  for (const venda of vendas) {
    const grupo = venda[campoGrupo]?.trim().replace(/\s+/g, " ") || "Não informado";
    const detalhe = venda[campoDetalhe]?.trim().replace(/\s+/g, " ") || "Não informado";
    const grupoId = grupo.toLocaleUpperCase("pt-BR");
    const chave = JSON.stringify([grupoId, detalhe.toLocaleUpperCase("pt-BR")]);
    const base = grupos.get(grupoId) ?? { grupo, total: 0 };
    const linha = linhas.get(chave) ?? { grupo: grupoId, detalhe, faturamento: 0, notas: new Set<string>() };
    const valor = valorItem(venda);
    base.total += valor;
    linha.faturamento += valor;
    linha.notas.add(chaveDaNota(venda));
    grupos.set(grupoId, base);
    linhas.set(chave, linha);
  }

  return Array.from(linhas, ([chave, linha]) => {
    const base = grupos.get(linha.grupo)!;
    return {
      chave, grupo: base.grupo, detalhe: linha.detalhe, faturamento: linha.faturamento, notas: linha.notas.size,
      participacao: razaoObservada(linha.faturamento * 100, base.total),
    };
  }).sort((a, b) => b.faturamento - a.faturamento || a.chave.localeCompare(b.chave, "pt-BR"));
}

