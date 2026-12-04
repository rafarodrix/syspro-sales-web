import { Suspense } from "react";
import { obterVendas, SalesIntegrationError } from "@/lib/sales-service";
import type { ServerPageContextResult } from "@/lib/server-page-context";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { DashboardView } from "@/components/dashboard-view";
import { resolveServerPageContext } from "@/lib/server-page-context";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    empresa?: string;
    periodoInicial?: string;
    periodoFinal?: string;
    comparacao?: string;
    comparacaoInicial?: string;
    comparacaoFinal?: string;
  }>;
}) {
  const ctx = await resolveServerPageContext({
    permissao: "dashboard:visualizar",
    searchParams,
    carregarPeriodoAnterior: true,
    comparacaoMesAnteriorPadrao: true,
    ignorarPeriodoCookie: true,
    semVendas: true,
  });

  return (
    <NavApp empresaSelecionada={ctx.empresaSelecionada}>
      <Suspense key={JSON.stringify([ctx.empresaSelecionada, ctx.periodo, ctx.periodoAnterior])} fallback={<DashboardLoading />}>
        <DashboardData ctx={ctx} />
      </Suspense>
    </NavApp>
  );
}

function DashboardLoading() {
  return <section aria-busy="true" className="space-y-4">
    <p role="status" className="text-sm text-muted-foreground">Consultando os indicadores da empresa selecionada...</p>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24" />)}
    </div>
  </section>;
}

async function DashboardData({ ctx }: { ctx: ServerPageContextResult }) {
  let vendas: VendaComEmpresa[] = [];
  let vendasAnteriores: VendaComEmpresa[] = [];
  let comparacaoDisponivel = false;
  let erroInicial: string | undefined;
  const consultar = (periodo: { inicial: string; final: string }) => obterVendas({
    actorId: ctx.userId, empresasLiberadas: ctx.empresas, empresaSelecionadaId: ctx.empresaSelecionada,
    dtInicial: periodo.inicial, dtFinal: periodo.final,
  });
  try {
    const [atual, anterior] = await Promise.all([
      consultar(ctx.periodo),
      ctx.periodoAnterior ? consultar(ctx.periodoAnterior).then(dados => ({ dados, disponivel: true }), () => ({ dados: [] as VendaComEmpresa[], disponivel: false })) : Promise.resolve({ dados: [] as VendaComEmpresa[], disponivel: false }),
    ]);
    vendas = atual;
    vendasAnteriores = anterior.dados;
    comparacaoDisponivel = anterior.disponivel;
  } catch (error) {
    erroInicial = error instanceof SalesIntegrationError ? error.message : "Não foi possível carregar os dados de vendas.";
  }
  return (
      <DashboardView
        key={ctx.empresaSelecionada ?? "sem-empresa"}
        empresas={ctx.empresas.map((item) => ({
          id: item.id,
          cnpj: item.cnpj,
          razaoSocial: item.razaoSocial,
        }))}
        empresaInicial={ctx.empresaSelecionada}
        initialPeriod={ctx.periodo}
        initialVendas={vendas}
        initialPeriodoAnterior={ctx.periodoAnterior}
        initialModoComparacao={ctx.modoComparacao}
        initialComparacaoPersonalizada={ctx.comparacaoPersonalizada}
        initialVendasAnteriores={vendasAnteriores}
        initialComparacaoDisponivel={comparacaoDisponivel}
        initialError={erroInicial}
      />
  );
}
