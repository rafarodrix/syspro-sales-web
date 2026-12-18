"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarProducaoApi, ErroRelatorioApi, mesmoPeriodo, type RespostaProducao } from "@/lib/relatorios-client";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DateRangeFilter, periodoMesAtual, type Periodo } from "@/components/date-range-filter";
import { FeedbackState } from "@/components/feedback-state";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { ReportTable } from "@/components/relatorios/report-table";
import { ReportDiagnostics } from "@/components/relatorios/report-diagnostics";
import { StatusRelatorio } from "@/components/relatorios/ui/status-relatorio";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { formatarNumero } from "@/lib/formatters";
import { prepararArquivoCsv } from "@/lib/exportar-csv";
import type { ProducaoNormalizada } from "@/lib/producao";

export function ProducaoView({ empresaId }: { empresaId: string }) {
  const queryClient = useQueryClient();
  const consultaAtiva = useRef<AbortController | null>(null);
  useEffect(() => () => consultaAtiva.current?.abort(), [empresaId]);
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoMesAtual());
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [naoAutorizada, setNaoAutorizada] = useState(false);
  const [dados, setDados] = useState<RespostaProducao | null>(null);

  async function consultar(alvo: Periodo = periodo) {
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setErro(null);
    setNaoAutorizada(false);
    try {
      const json = await buscarProducaoApi(empresaId,alvo,{queryClient,signal:controller.signal,forcarAtualizacao:mesmoPeriodo(dados?.periodo,alvo)});
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setDados(json);
      toast.success(`${json.itens.length} registro(s) de produção.`);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setDados(null);
      setNaoAutorizada(causa instanceof ErroRelatorioApi && causa.rotaNaoAutorizada);
      setErro(causa instanceof Error ? causa.message : "Erro ao consultar produção.");
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }

  function exportar() {
    const itens = dados?.itens ?? [];
    if (!itens.length) {
      toast.error("Nada para exportar.");
      return;
    }
    return prepararArquivoCsv(
      `producao-${(dados?.empresaNome ?? "empresa").replace(/[^\w-]+/g, "-").toLowerCase()}-${dados?.periodo.inicial ?? ""}-a-${dados?.periodo.final ?? ""}`,
      ["Data", "Código", "Produto", "Quantidade", "Produzido", "Operador", "Observação"],
      itens.map((item) => [
        item.data ?? "",
        item.codigo,
        item.produto,
        item.quantidade,
        item.produzido,
        item.operador,
        item.observacao,
      ]),
    );

  }

  return (
    <ReportVisaoProvider><div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3">
        <PageHeader
          titulo="Produção"
          meta={dados ? `${dados.empresaNome} · ${formatarDataInputParaBR(dados.periodo.inicial)} a ${formatarDataInputParaBR(dados.periodo.final)}` : "Previsto x produzido por produto e operador"}
        />
        <SearchToolbar recolherMobile filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading} />} />
      </div>

      {!loading && !erro && dados && !mesmoPeriodo(dados.periodo,periodo) && <p role="status" className="text-xs text-muted-foreground">Período alterado. Consulte para atualizar os resultados.</p>}
      {erro ? (
        <FeedbackState
          variant={naoAutorizada ? "unavailable" : "error"}
          title={naoAutorizada ? "Rota de produção ainda não liberada" : "Não foi possível consultar"}
          description={erro}
          onRetry={naoAutorizada ? undefined : () => consultar()}
        />
      ) : null}

      {loading ? (
        <FeedbackState variant="loading" title="Consultando produção" />
      ) : dados ? (
        <>
          <MetricsStrip layout="relatorio"
            itens={[
              {
                rotulo: "Registros",
                valor: formatarNumero(dados.resumo.registros, 0),
                detalhe: `${formatarNumero(dados.resumo.produtosDistintos, 0)} produto(s)`,
                definicao: "Linhas retornadas pela rota de produção no período.",
              },
              {
                rotulo: "Quantidade prevista",
                valor: formatarNumero(dados.resumo.quantidade, 2),
                definicao: "Soma da quantidade informada em cada registro.",
              },
              {
                rotulo: "Produzido",
                valor: formatarNumero(dados.resumo.produzido, 2),
                definicao: "Soma da quantidade efetivamente produzida.",
              },
              {
                rotulo: "Diferença",
                valor: formatarNumero(dados.resumo.diferenca, 2),
                detalhe: "produzido − previsto",
                attention: dados.resumo.diferenca < 0,
                definicao: "Diferença entre produzido e previsto; negativo indica produção abaixo do previsto.",
              },
            ]}
          />

          <ReportBarraVisao><h2 className="titulo-secao">Produção no período</h2></ReportBarraVisao>
          <ReportTable<ProducaoNormalizada> listaDisponivel
            label="registros"
            caption="Produção no período"
            preferenceId={`producao:${empresaId}`}
            controlesTabela
            data={dados.itens}
            rowKey={(item, indice) => `${item.data ?? "sd"}-${item.codigo}-${indice}`}
            exportacao={{titulo:"Produção",contexto:{empresaNome:dados.empresaNome,quantidadeEmpresas:1,periodo:dados.periodo}}}
            exportExtras={[{id:"producao-csv-completo",titulo:"CSV completo de produção",descricao:"Campos específicos de produção",prepararArquivo:async()=>exportar()}]}
            columns={[
              {
                id: "data",
                header: <>Data</>,
                kind: "date",
                value: (item) => item.data,
                cell: (item) => <span className="text-xs">{item.data ? formatarDataInputParaBR(item.data) : "—"}</span>,
              },
              {
                id: "codigo",
                header: <>Código</>,
                kind: "name",
                value: (item) => item.codigo,
                cell: (item) => <span className="font-mono text-xs">{item.codigo || "—"}</span>,
              },
              {
                id: "produto",
                header: <>Produto</>,
                kind: "name",
                value: (item) => item.produto,
                cell: (item) => <>{item.produto || "—"}</>,
              },
              {
                id: "quantidade",
                header: <>Previsto</>,
                kind: "number",
                value: (item) => item.quantidade,
                cell: (item) => <>{formatarNumero(item.quantidade, 2)}</>,
              },
              {
                id: "produzido",
                header: <>Produzido</>,
                kind: "number",
                value: (item) => item.produzido,
                cell: (item) => <span className="font-semibold">{formatarNumero(item.produzido, 2)}</span>,
              },
              {
                id: "operador",
                header: <>Operador</>,
                kind: "name",
                value: (item) => item.operador,
                cell: (item) => <span className="text-xs text-muted-foreground">{item.operador || "—"}</span>,
              },
              {
                id: "observacao",
                header: <>Observação</>,
                kind: "name",
                value: (item) => item.observacao,
                cell: (item) => <span className="text-xs text-muted-foreground">{item.observacao || "—"}</span>,
              },
            ]}
          />

          <ReportDiagnostics tema="Universo da produção no período consultado" metricas={[
            {label:"Operadores",value:formatarNumero(dados.resumo.operadores,0),definicao:"Operadores distintos nos registros do período."},
          ]}/>
          {dados.avisoEmpresa && <StatusRelatorio itens={[{rotulo:"Atenção",valor:"A base devolveu outra empresa_codigo",destaque:true,definicao:"Confira a configuração da filial no Syspro."}]}/>}
        </>
      ) : !erro ? <FeedbackState variant="empty" title="Consulte a produção" description="Selecione o período e consulte os registros." /> : null}
    </div></ReportVisaoProvider>
  );
}
