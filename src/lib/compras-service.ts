import { obterDadosComerciaisComKardex } from "@/lib/comercial-dados-service";
import { montarRelatorioCompras } from "@/lib/relatorio-compras";

/** Mantém integralmente as janelas, ordem, filtros e cálculo de compras. */
export async function obterRelatorioCompras(opcoes: Parameters<typeof obterDadosComerciaisComKardex>[0]) {
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const { vendas, movimentos, periodo } = await obterDadosComerciaisComKardex(opcoes);
  return montarRelatorioCompras(vendas, movimentos, periodo, { grupoEstoquePadrao: opcoes.empresa.grupoEstoquePadrao }, hoje);
}
