import { Suspense } from "react";
import { temPermissao } from "@/lib/role-permissions";
import { obterVendas, SalesIntegrationError } from "@/lib/sales-service";
import type { ServerPageContextResult } from "@/lib/server-page-context";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { DashboardView } from "@/components/dashboard-view";
import { resolveServerPageContext } from "@/lib/server-page-context";

export type Visao360SearchParams = Promise<{
    empresa?: string;
    periodoInicial?: string;
    periodoFinal?: string;
    comparacao?: string;
    comparacaoInicial?: string;
    comparacaoFinal?: string;
}>;

export async function Visao360Page({ searchParams, pagina = "dashboard" }: { searchParams: Visao360SearchParams; pagina?: "dashboard" | "oportunidades" }) {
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
        <DashboardData ctx={ctx} pagina={pagina} />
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

async function DashboardData({ ctx, pagina }: { ctx: ServerPageContextResult; pagina: "dashboard" | "oportunidades" }) {
  let vendas: VendaComEmpresa[] = [];
  let erroInicial: string | undefined;
  let initialConsultaEm: string | undefined;
  const consultar = (periodo: { inicial: string; final: string }) => obterVendas({
    actorId: ctx.userId, empresasLiberadas: ctx.empresas, empresaSelecionadaId: ctx.empresaSelecionada,
    dtInicial: periodo.inicial, dtFinal: periodo.final,
  });
  try {
    vendas = await consultar(ctx.periodo);
    initialConsultaEm = new Date().toISOString();
  } catch (error) {
    erroInicial = error instanceof SalesIntegrationError ? error.message : "Não foi possível carregar os dados de vendas.";
  }
  return (
      <DashboardView
        key={JSON.stringify([pagina,ctx.userId,ctx.empresaSelecionada,ctx.periodo,ctx.periodoAnterior])}
        pagina={pagina}
        usuarioId360={ctx.userId}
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
        initialComparacaoDisponivel={false}
        carregarComparacaoInicial={Boolean(ctx.empresaSelecionada && ctx.periodoAnterior && !erroInicial)}
        initialError={erroInicial}
        initialConsultaEm={initialConsultaEm}
        podeVerVendas={temPermissao(ctx.userRole,"vendas:visualizar")}
        acessos360={{ compras: temPermissao(ctx.userRole,"compras:visualizar"), entregas: temPermissao(ctx.userRole,"entregas:visualizar"), financeiro: temPermissao(ctx.userRole,"relatorios:visualizar"), relatorios: temPermissao(ctx.userRole,"relatorios:visualizar") }}
        alvoDias360={ctx.empresas.find(e=>e.id===ctx.empresaSelecionada)?.coberturaCompraDias ?? 30}
      />
  );
}
