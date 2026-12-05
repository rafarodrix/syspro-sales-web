import type { VendaProduto } from "@/lib/syspro-api";
import {
  analiseContribuicaoVariacao,
  analiseDescontoSemRetorno,
  analiseDriversVendedores,
  classeAPerdendoParticipacao,
  mudancaMixTopProdutos,
  valorItem,
} from "@/lib/vendas";

export type NaturezaAlertaGerencial =
  | "risco"
  | "oportunidade"
  | "mudanca"
  | "informativo";

export type PrioridadeAlertaGerencial = "alta" | "media" | "baixa";

export interface AlertaGerencial {
  id: string;
  titulo: string;
  detalhe: string;
  natureza: NaturezaAlertaGerencial;
  prioridade: PrioridadeAlertaGerencial;
  score: number;
  impacto?: number;
  relatorio: "clientes" | "vendedores" | "descontos" | "curva-abc";
}

function prioridadePorImpacto(
  impacto: number,
  referencia: number,
): PrioridadeAlertaGerencial {
  const proporcao = referencia > 0 ? Math.abs(impacto) / referencia : 0;
  if (proporcao >= 0.05) return "alta";
  if (proporcao >= 0.02) return "media";
  return "baixa";
}

function pesoPrioridade(prioridade: PrioridadeAlertaGerencial): number {
  return prioridade === "alta" ? 300 : prioridade === "media" ? 200 : 100;
}

function scoreAlerta(
  prioridade: PrioridadeAlertaGerencial,
  impacto: number,
  referencia: number,
): number {
  const proporcao = referencia > 0 ? Math.abs(impacto) / referencia : 0;
  return pesoPrioridade(prioridade) + Math.min(99, proporcao * 100);
}

export function gerarAlertasGerenciais(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  limite = 5,
): AlertaGerencial[] {
  if (!vendasAnteriores.length) return [];

  const alertas: AlertaGerencial[] = [];
  const faturamentoAtual = vendasAtuais.reduce(
    (total, venda) => total + valorItem(venda),
    0,
  );
  const faturamentoAnterior = vendasAnteriores.reduce(
    (total, venda) => total + valorItem(venda),
    0,
  );
  const referencia = Math.max(faturamentoAtual, faturamentoAnterior, 1);
  const impactoMinimo = Math.max(500, referencia * 0.005);

  const clientes = analiseContribuicaoVariacao(
    vendasAtuais,
    vendasAnteriores,
    "cliente",
    3,
  );
  if (clientes.queda.length) {
    const impacto = clientes.queda.reduce(
      (total, item) => total + item.diferenca,
      0,
    );
    if (Math.abs(impacto) >= impactoMinimo) {
      const prioridade = prioridadePorImpacto(impacto, referencia);
      alertas.push({
        id: "clientes-queda",
        titulo: `${clientes.queda.length} cliente${clientes.queda.length === 1 ? "" : "s"} entre os maiores impactos negativos`,
        detalhe: `Contribuição conjunta de ${impacto.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })} na variação de receita.`,
        natureza: "risco",
        prioridade,
        impacto,
        score: scoreAlerta(prioridade, impacto, referencia),
        relatorio: "clientes",
      });
    }
  }

  const descontos = analiseDescontoSemRetorno(
    vendasAtuais,
    vendasAnteriores,
    5,
  );
  if (descontos.length) {
    const impacto = descontos.reduce(
      (total, item) => total + item.variacaoFaturamento,
      0,
    );
    const prioridade: PrioridadeAlertaGerencial =
      descontos[0].aumentoPp >= 3 || Math.abs(impacto) >= referencia * 0.03
        ? "alta"
        : "media";
    alertas.push({
      id: "desconto-sem-retorno",
      titulo: `${descontos.length} vendedor${descontos.length === 1 ? "" : "es"} com desconto maior sem crescimento de receita`,
      detalhe: `Maior sinal: ${descontos[0].vendedor}, +${descontos[0].aumentoPp.toLocaleString(
        "pt-BR",
        { maximumFractionDigits: 1 },
      )} p.p. de desconto.`,
      natureza: "risco",
      prioridade,
      impacto,
      score: scoreAlerta(prioridade, impacto, referencia) + 15,
      relatorio: "descontos",
    });
  }

  const drivers = analiseDriversVendedores(vendasAtuais, vendasAnteriores);
  const ticketEmQueda = drivers.filter((item) => item.ticketEmQueda);
  if (ticketEmQueda.length) {
    const impacto = ticketEmQueda.reduce(
      (total, item) => total + item.diferencaFaturamento,
      0,
    );
    const prioridade: PrioridadeAlertaGerencial =
      impacto >= referencia * 0.05 ? "media" : "baixa";
    alertas.push({
      id: "ticket-em-queda",
      titulo: `${ticketEmQueda.length} vendedor${ticketEmQueda.length === 1 ? "" : "es"} crescendo com ticket em queda`,
      detalhe: `Maior crescimento: ${ticketEmQueda[0].vendedor}.`,
      natureza: "mudanca",
      prioridade,
      impacto,
      score: scoreAlerta(prioridade, impacto, referencia),
      relatorio: "vendedores",
    });
  }

  const oportunidadeVendedor = drivers.find(
    (item) =>
      item.diferencaFaturamento >= impactoMinimo &&
      !item.ticketEmQueda &&
      (item.driver === "ticket" || item.driver === "ambos"),
  );
  if (oportunidadeVendedor) {
    const impacto = oportunidadeVendedor.diferencaFaturamento;
    const prioridade = prioridadePorImpacto(impacto, referencia);
    alertas.push({
      id: "oportunidade-vendedor",
      titulo: `${oportunidadeVendedor.vendedor} cresceu com melhora de ticket`,
      detalhe: `Contribuição positiva de ${impacto.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      })}; crescimento puxado por ${oportunidadeVendedor.driver === "ambos" ? "mais pedidos e ticket" : "ticket maior"}.`,
      natureza: "oportunidade",
      prioridade,
      impacto,
      score: scoreAlerta(prioridade, impacto, referencia) + 5,
      relatorio: "vendedores",
    });
  }

  const classeA = classeAPerdendoParticipacao(
    vendasAtuais,
    vendasAnteriores,
    5,
  );
  if (classeA.length) {
    const perdaPp = Math.abs(classeA[0].diferencaPp);
    const prioridade: PrioridadeAlertaGerencial =
      perdaPp >= 5 ? "alta" : perdaPp >= 2 ? "media" : "baixa";
    alertas.push({
      id: "classe-a-perda",
      titulo: `${classeA.length} produto${classeA.length === 1 ? "" : "s"} Classe A perdendo participação`,
      detalhe: `Maior perda: ${classeA[0].produto}, ${classeA[0].diferencaPp.toLocaleString(
        "pt-BR",
        { maximumFractionDigits: 1 },
      )} p.p.`,
      natureza: "risco",
      prioridade,
      score: pesoPrioridade(prioridade) + Math.min(99, perdaPp * 5),
      relatorio: "curva-abc",
    });
  }

  const mix = mudancaMixTopProdutos(vendasAtuais, vendasAnteriores, 10);
  if (mix.itensNovosNoTop > 0 && mix.renovacaoPercentual >= 20) {
    const prioridade: PrioridadeAlertaGerencial =
      mix.renovacaoPercentual >= 50 ? "media" : "baixa";
    alertas.push({
      id: "renovacao-mix",
      titulo: `Top 10 teve ${mix.renovacaoPercentual.toLocaleString("pt-BR", {
        maximumFractionDigits: 1,
      })}% de renovação`,
      detalhe: `${mix.itensNovosNoTop} produto${mix.itensNovosNoTop === 1 ? "" : "s"} entrou${mix.itensNovosNoTop === 1 ? "" : "aram"} no Top 10.`,
      natureza: "mudanca",
      prioridade,
      score:
        pesoPrioridade(prioridade) +
        Math.min(99, mix.renovacaoPercentual),
      relatorio: "curva-abc",
    });
  }

  return alertas
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limite));
}
