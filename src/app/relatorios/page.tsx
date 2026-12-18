import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { REPORT_DEFINITIONS } from "@/lib/report-definitions";
import { RelatoriosView } from "@/components/relatorios-view";
import { resolveServerPageContext, type ServerPageContextResult } from "@/lib/server-page-context";

export default async function RelatoriosPage({
  searchParams,
}: {
  searchParams: Promise<{
    empresa?: string;
    aba?: string;
    periodoInicial?: string;
    periodoFinal?: string;
    comparacao?: string;
    comparacaoInicial?: string;
    comparacaoFinal?: string;
    busca?: string;
    classe?: string;
    metrica?: string;
    margem?: string;
  }>;
}) {
  const params = await searchParams;
  const ctx = await resolveServerPageContext({
    permissao: "relatorios:visualizar",
    searchParams,
    carregarPeriodoAnterior: true,
    comparacaoMesAnteriorPadrao: true,
    ignorarPeriodoCookie: true,
    semVendas: true,
  });

  return (
    <NavApp empresaSelecionada={ctx.empresaSelecionada} periodoNavegacao={ctx.periodo}>
      <Suspense key={JSON.stringify([ctx.empresaSelecionada, ctx.abaParam, ctx.periodo, ctx.periodoAnterior, ctx.modoComparacao])} fallback={<section aria-busy="true" className="space-y-3"><p role="status" className="text-sm text-muted-foreground">Consultando dados da empresa selecionada...</p><Skeleton className="h-24" /><Skeleton className="h-64" /></section>}>
        <RelatoriosData ctx={ctx} params={params} />
      </Suspense>
    </NavApp>
  );
}

function RelatoriosData({ ctx, params }: { ctx: ServerPageContextResult; params: { aba?: string; busca?: string; classe?: string; metrica?: string; margem?: string } }) {
  const comparaPeriodo = REPORT_DEFINITIONS.find(r => r.id === ctx.abaParam)?.comparaPeriodo !== false;
  return (
      <RelatoriosView
        key={`${ctx.empresaSelecionada ?? "sem-empresa"}-${ctx.abaParam ?? "default"}`}
        empresas={ctx.empresas.map((e) => ({
          id: e.id,
          cnpj: e.cnpj,
          razaoSocial: e.razaoSocial,
          grupoId: e.grupo?.id,
          grupoNome: e.grupo?.nome,
        }))}
        empresaInicial={ctx.empresaSelecionada}
        abaInicial={ctx.abaParam}
        initialPeriod={ctx.periodo}
        initialPeriodoAnterior={ctx.periodoAnterior}
        initialModoComparacao={ctx.modoComparacao}
        initialComparacaoPersonalizada={ctx.comparacaoPersonalizada}
        initialComparacaoDisponivel={comparaPeriodo && ctx.comparacaoDisponivel}
        carregarComparacaoInicial={comparaPeriodo && params.aba !== "margens" && Boolean(ctx.empresaSelecionada && ctx.periodoAnterior)}
        userId={ctx.userId}
        buscaInicial={params.busca}
        classeInicial={params.classe}
        metricaInicial={params.metrica}
        margemInicial={params.margem}
      />
  );
}
