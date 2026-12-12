import type { VendaProduto } from "./syspro-api";
import { chaveDaNota, valorItem, type ItemCurvaABC, type ItemEvolucaoVendas } from "./vendas";
import { razaoObservada } from "./analytics-contract";

export const COMPOSICOES = {
  vendedores: { grupo: "Vendedor", detalhe: "Departamento", titulo: "Departamentos por vendedor", campos: ["vendedor_nome", "produto_departamento"] },
  departamentos: { grupo: "Departamento", detalhe: "UF", titulo: "Mercados por departamento", campos: ["produto_departamento", "cliente_uf"] },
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

export function resumirClassesPorDepartamento(itens: readonly ItemCurvaABC[]) {
  const grupos = new Map<string, { departamento: string; classe: ItemCurvaABC["classe"]; itens: number; faturamento: number }>();
  for (const item of itens) {
    const departamento = item.departamento.trim() || "Sem departamento";
    const chave = JSON.stringify([departamento.toLocaleUpperCase("pt-BR"), item.classe]);
    const grupo = grupos.get(chave) ?? { departamento, classe: item.classe, itens: 0, faturamento: 0 };
    grupo.itens++;
    grupo.faturamento += item.total;
    grupos.set(chave, grupo);
  }
  return [...grupos.values()].sort((a, b) => a.classe.localeCompare(b.classe) || b.faturamento - a.faturamento || a.departamento.localeCompare(b.departamento, "pt-BR"));
}

/** A série diária vem ordenada e inclui os dias sem venda do período aplicado. */
export function evolucaoSemanal(dias: readonly Pick<ItemEvolucaoVendas, "periodo" | "pedidos" | "faturamento">[]) {
  const semanas = new Map<string, { inicio: string; fim: string; dias: number; pedidos: number; faturamento: number }>();
  for (const dia of dias) {
    const segunda = new Date(dia.periodo + "T00:00:00Z");
    segunda.setUTCDate(segunda.getUTCDate() - (segunda.getUTCDay() + 6) % 7);
    const chave = segunda.toISOString().slice(0, 10);
    const semana = semanas.get(chave) ?? { inicio: dia.periodo, fim: dia.periodo, dias: 0, pedidos: 0, faturamento: 0 };
    semana.fim = dia.periodo;
    semana.dias++;
    semana.pedidos += dia.pedidos;
    semana.faturamento += dia.faturamento;
    semanas.set(chave, semana);
  }
  return [...semanas.values()].map(semana => ({ ...semana, ticket: razaoObservada(semana.faturamento, semana.pedidos) }));
}
