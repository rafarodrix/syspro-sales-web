import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { RelatoriosView } from "@/components/relatorios-view";
import { resolveServerPageContext, carregarVendasContexto, type ServerPageContextResult } from "@/lib/server-page-context";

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
    <NavApp empresaSelecionada={ctx.empresaSelecionada}>
      <Suspense key={JSON.stringify([ctx.empresaSelecionada, ctx.abaParam, ctx.periodo, ctx.periodoAnterior, ctx.modoComparacao])} fallback={<section aria-busy="true" className="space-y-3"><p role="status" className="text-sm text-muted-foreground">Consultando dados da empresa selecionada...</p><Skeleton className="h-24" /><Skeleton className="h-64" /></section>}>
        <RelatoriosData ctx={ctx} params={params} />
      </Suspense>
    </NavApp>
  );
}

async function RelatoriosData({ ctx, params }: { ctx: ServerPageContextResult; params: { aba?: string; busca?: string; classe?: string; metrica?: string; margem?: string } }) {
  if (params.aba !== "margens") {
    const anterior = ctx.periodoAnterior;
    ctx = { ...await carregarVendasContexto({ ...ctx, periodoAnterior: undefined }), periodoAnterior: anterior, comparacaoDisponivel: false };
  }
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
        initialVendas={ctx.vendas}
        initialPeriodoAnterior={ctx.periodoAnterior}
        initialModoComparacao={ctx.modoComparacao}
        initialComparacaoPersonalizada={ctx.comparacaoPersonalizada}
        initialVendasAnteriores={ctx.vendasAnteriores}
        initialComparacaoDisponivel={ctx.comparacaoDisponivel}
        carregarComparacaoInicial={params.aba !== "margens" && !ctx.erroInicial && Boolean(ctx.empresaSelecionada && ctx.periodoAnterior)}
        initialError={ctx.erroInicial}
        userId={ctx.userId}
        buscaInicial={params.busca}
        classeInicial={params.classe}
        metricaInicial={params.metrica}
        margemInicial={params.margem}
      />
  );
}
