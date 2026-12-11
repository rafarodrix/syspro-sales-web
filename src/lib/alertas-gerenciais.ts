import type { VendaProduto } from "@/lib/syspro-api";
import {
  analiseContribuicaoVariacao,
  analiseDescontoSemRetorno,
  analiseDriversVendedores,
  compararParticipacaoClasseA,
  compararMixABC,
  classificarProdutosABC,
  consolidarProdutosVenda,
  rankearProdutosConsolidados,
  type ProdutoConsolidado,
  type ResumoMargens,
  resumirMargens,
  valorItem,
} from "@/lib/vendas";

export type NivelAlertaGerencial = "atencao" | "informativo";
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
  nivel: NivelAlertaGerencial;
  natureza: NaturezaAlertaGerencial;
  prioridade: PrioridadeAlertaGerencial;
  score: number;
  impacto?: number;
  acao?: string;
  tipoImpacto?: "prejuizo" | "variacao-receita";
  evidencias?: {rotulo:string; referencia?:string; valor?:number; detalhe:string}[];
  totalEvidencias?: number;
  relatorio: "clientes" | "vendedores" | "curva-abc";
}

function pesoPrioridade(prioridade: PrioridadeAlertaGerencial): number {
  return prioridade === "alta" ? 300 : prioridade === "media" ? 200 : 100;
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

function scoreAlerta(
  prioridade: PrioridadeAlertaGerencial,
  impacto = 0,
  referencia = 1,
  bonus = 0,
): number {
  const proporcao = referencia > 0 ? Math.abs(impacto) / referencia : 0;
  return pesoPrioridade(prioridade) + Math.max(0, Math.min(99, proporcao * 100 + bonus));
}

function nivelDaPrioridade(
  prioridade: PrioridadeAlertaGerencial,
  natureza: NaturezaAlertaGerencial,
): NivelAlertaGerencial {
  return natureza === "risco" || prioridade === "alta"
    ? "atencao"
    : "informativo";
}

export function gerarAlertasGerenciais(
  vendasAtuais: VendaProduto[],
  vendasAnteriores: VendaProduto[],
  limite = 5,
  comparacaoDisponivel = vendasAnteriores.length > 0,
  compartilhado?: { produtos: readonly ProdutoConsolidado[]; resumo: ResumoMargens; faturamentoAtual: number; faturamentoAnterior?: number },
): AlertaGerencial[] {
  const alertas: AlertaGerencial[] = [];
  const faturamentoAtual = compartilhado?.faturamentoAtual ?? vendasAtuais.reduce(
    (total, venda) => total + valorItem(venda),
    0,
  );
  const faturamentoAnterior = compartilhado?.faturamentoAnterior ?? vendasAnteriores.reduce(
    (total, venda) => total + valorItem(venda),
    0,
  );
  const referencia = Math.max(faturamentoAtual, faturamentoAnterior, 1);
  const impactoMinimo = Math.max(500, referencia * 0.005);

  const resumo = compartilhado?.resumo ?? resumirMargens(vendasAtuais);
  if (vendasAtuais.length && resumo.coberturaCusto < 100) {
    const prioridade: PrioridadeAlertaGerencial =
      resumo.coberturaCusto < 75 ? "alta" : "media";
    const natureza: NaturezaAlertaGerencial = "risco";
    alertas.push({
      id: "custo-incompleto",
      titulo: "Cobertura de custo incompleta",
      detalhe: `${resumo.coberturaCusto.toLocaleString("pt-BR", {
        maximumFractionDigits: 1,
      })}% do faturamento possui custo de reposição informado.`,
      nivel: nivelDaPrioridade(prioridade, natureza),
      natureza,
      prioridade,
      score: pesoPrioridade(prioridade) + Math.max(0, Math.min(99, 100 - resumo.coberturaCusto)),
      relatorio: "vendedores",
    });
  }

  const consolidados = compartilhado?.produtos ?? consolidarProdutosVenda(vendasAtuais);
  const produtos = rankearProdutosConsolidados(
    consolidados,
    Number.MAX_SAFE_INTEGER,
    "faturamento",
  );
  const negativos = produtos.filter(
    (item) => item.coberturaCusto > 0 && item.lucroBruto < 0,
  );
  if (negativos.length) {
    const prejuizo = negativos.reduce(
      (total, item) => total + item.lucroBruto,
      0,
    );
    const prioridade = prioridadePorImpacto(prejuizo, referencia);
    const natureza: NaturezaAlertaGerencial = "risco";
    alertas.push({
      id: "produtos-margem-negativa",
      titulo: `${negativos.length} produto${negativos.length === 1 ? "" : "s"} com margem negativa`,
      detalhe: `Prejuízo bruto coberto de ${Math.abs(prejuizo).toLocaleString(
        "pt-BR",
        { style: "currency", currency: "BRL" },
      )}.`,
      nivel: nivelDaPrioridade(prioridade, natureza),
      natureza,
      prioridade,
      impacto: prejuizo,
      tipoImpacto: "prejuizo",
      totalEvidencias: negativos.length,
      evidencias: [...negativos].sort((a,b)=>a.lucroBruto-b.lucroBruto).slice(0,10).map(p=>({rotulo:p.produto,referencia:p.codigo,valor:p.lucroBruto,detalhe:`Lucro bruto coberto · cobertura de custo ${p.coberturaCusto.toFixed(1)}%`})),
      score: scoreAlerta(prioridade, prejuizo, referencia, 20),
      relatorio: "curva-abc",
    });
  }

  const faturamentoMedio = produtos.length
    ? produtos.reduce((total, item) => total + item.faturamento, 0) /
      produtos.length
    : 0;
  const altoVolumeBaixaMargem = produtos.filter(
    (item) =>
      item.faturamento >= faturamentoMedio &&
      item.coberturaCusto >= 90 &&
      item.margemBruta < 10,
  );
  if (altoVolumeBaixaMargem.length) {
    const prioridade: PrioridadeAlertaGerencial = "media";
    const natureza: NaturezaAlertaGerencial = "risco";
    alertas.push({
      id: "alto-volume-baixa-margem",
      titulo: `${altoVolumeBaixaMargem.length} produto${altoVolumeBaixaMargem.length === 1 ? "" : "s"} de alto volume com margem abaixo de 10%`,
      detalhe: `Maior faturamento no grupo: ${altoVolumeBaixaMargem[0].produto}.`,
      nivel: nivelDaPrioridade(prioridade, natureza),
      natureza,
      prioridade,
      score: pesoPrioridade(prioridade) + 10,
      relatorio: "curva-abc",
    });
  }

  if (comparacaoDisponivel && vendasAnteriores.length) {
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
        const natureza: NaturezaAlertaGerencial = "risco";
        alertas.push({
          id: "clientes-queda",
          tipoImpacto: "variacao-receita",
          totalEvidencias: clientes.queda.length,
          evidencias: clientes.queda.map(c=>({rotulo:c.nome,valor:c.diferenca,detalhe:`Receita anterior: ${c.anterior.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})} · atual: ${c.atual.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}`})),
          titulo: `${clientes.queda.length} cliente${clientes.queda.length === 1 ? "" : "s"} entre os maiores impactos negativos`,
          detalhe: `Contribuição conjunta de ${impacto.toLocaleString(
            "pt-BR",
            { style: "currency", currency: "BRL" },
          )} na variação de receita.`,
          nivel: nivelDaPrioridade(prioridade, natureza),
          natureza,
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
        descontos[0].aumentoPp >= 3 ||
        Math.abs(impacto) >= referencia * 0.03
          ? "alta"
          : "media";
      const natureza: NaturezaAlertaGerencial = "risco";
      alertas.push({
        id: "desconto-sem-retorno",
        tipoImpacto:"variacao-receita",
        totalEvidencias:descontos.length,
        evidencias:descontos.map(d=>({rotulo:d.vendedor,valor:d.variacaoFaturamento,detalhe:`Aumento de desconto: ${d.aumentoPp.toFixed(1)} p.p. · indício, não causalidade`})),
        titulo: `${descontos.length} vendedor${descontos.length === 1 ? "" : "es"} com desconto maior sem crescimento de receita`,
        detalhe: `Maior sinal: ${descontos[0].vendedor}, +${descontos[0].aumentoPp.toLocaleString(
          "pt-BR",
          { maximumFractionDigits: 1 },
        )} p.p. de desconto.`,
        nivel: nivelDaPrioridade(prioridade, natureza),
        natureza,
        prioridade,
        impacto,
        score: scoreAlerta(prioridade, impacto, referencia, 15),
        relatorio: "vendedores",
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
      const natureza: NaturezaAlertaGerencial = "mudanca";
      alertas.push({
        id: "ticket-em-queda",
        titulo: `${ticketEmQueda.length} vendedor${ticketEmQueda.length === 1 ? "" : "es"} crescendo com ticket em queda`,
        detalhe: `Maior crescimento: ${ticketEmQueda[0].vendedor}.`,
        nivel: nivelDaPrioridade(prioridade, natureza),
        natureza,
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
      const natureza: NaturezaAlertaGerencial = "oportunidade";
      alertas.push({
        id: "oportunidade-vendedor",
        titulo: `${oportunidadeVendedor.vendedor} cresceu com melhora de ticket`,
        detalhe: `Contribuição positiva de ${impacto.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}; crescimento puxado por ${oportunidadeVendedor.driver === "ambos" ? "mais pedidos e ticket" : "ticket maior"}.`,
        nivel: nivelDaPrioridade(prioridade, natureza),
        natureza,
        prioridade,
        impacto,
        score: scoreAlerta(prioridade, impacto, referencia, 5),
        relatorio: "vendedores",
      });
    }

    const abcAtual = classificarProdutosABC(consolidados);
    const abcAnterior = classificarProdutosABC(consolidarProdutosVenda(vendasAnteriores));
    const classeA = compararParticipacaoClasseA(abcAtual, abcAnterior, 5);
    if (classeA.length) {
      const perdaPp = Math.abs(classeA[0].diferencaPp);
      const prioridade: PrioridadeAlertaGerencial =
        perdaPp >= 5 ? "alta" : perdaPp >= 2 ? "media" : "baixa";
      const natureza: NaturezaAlertaGerencial = "risco";
      alertas.push({
        id: "classe-a-perda",
        titulo: `${classeA.length} produto${classeA.length === 1 ? "" : "s"} Classe A perdendo participação`,
        detalhe: `Maior perda: ${classeA[0].produto}, ${classeA[0].diferencaPp.toLocaleString(
          "pt-BR",
          { maximumFractionDigits: 1 },
        )} p.p.`,
        nivel: nivelDaPrioridade(prioridade, natureza),
        natureza,
        prioridade,
        score: pesoPrioridade(prioridade) + Math.min(99, perdaPp * 5),
        relatorio: "curva-abc",
      });
    }

    const mix = compararMixABC(abcAtual, abcAnterior, 10);
    if (mix.itensNovosNoTop > 0 && mix.renovacaoPercentual >= 20) {
      const prioridade: PrioridadeAlertaGerencial =
        mix.renovacaoPercentual >= 50 ? "media" : "baixa";
      const natureza: NaturezaAlertaGerencial = "mudanca";
      alertas.push({
        id: "renovacao-mix",
        titulo: `Top 10 teve ${mix.renovacaoPercentual.toLocaleString("pt-BR", {
          maximumFractionDigits: 1,
        })}% de renovação`,
        detalhe: `${mix.itensNovosNoTop} produto${mix.itensNovosNoTop === 1 ? "" : "s"} entrou${mix.itensNovosNoTop === 1 ? "" : "aram"} no Top 10.`,
        nivel: nivelDaPrioridade(prioridade, natureza),
        natureza,
        prioridade,
        score:
          pesoPrioridade(prioridade) +
          Math.min(99, mix.renovacaoPercentual),
        relatorio: "curva-abc",
      });
    }
  }

  const acoes: Record<string, string> = {
    "custo-incompleto":"Conferir custos de reposição e itens sem custo antes de decidir sobre margem.",
    "produtos-margem-negativa":"Revisar preços, descontos e custos dos produtos com prejuízo coberto.",
    "alto-volume-baixa-margem":"Avaliar preços e condições comerciais dos produtos de maior receita.",
    "clientes-queda":"Revisar a carteira e investigar os clientes que reduziram compras.",
    "desconto-sem-retorno":"Conferir descontos concedidos e evolução de receita por vendedor.",
    "ticket-em-queda":"Investigar mix e valor médio dos documentos por vendedor.",
    "oportunidade-vendedor":"Investigar práticas comerciais que contribuíram para o crescimento.",
    "classe-a-perda":"Revisar disponibilidade, preço e demanda dos produtos Classe A.",
    "renovacao-mix":"Avaliar a composição do novo ranking e a rentabilidade dos produtos.",
  };
  return alertas.map(alerta => ({ ...alerta, acao: acoes[alerta.id] }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, Math.max(1, limite));
}
