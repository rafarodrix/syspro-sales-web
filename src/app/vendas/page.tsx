import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { VendasView } from "@/components/vendas-view";
import { resolveServerPageContext, type ServerPageContextResult } from "@/lib/server-page-context";

export default async function VendasPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; periodoInicial?: string; periodoFinal?: string }>;
}) {
  const ctx = await resolveServerPageContext({
    permissao: "vendas:visualizar",
    semVendas: true,
    searchParams,
  });

  return (
    <NavApp empresaSelecionada={ctx.empresaSelecionada} periodoNavegacao={ctx.periodo}>
      <Suspense key={JSON.stringify([ctx.empresaSelecionada, ctx.abaParam, ctx.periodo, ctx.periodoAnterior, ctx.modoComparacao])} fallback={<section aria-busy="true" className="space-y-3"><p role="status" className="text-sm text-muted-foreground">Consultando dados da empresa selecionada...</p><Skeleton className="h-24" /><Skeleton className="h-64" /></section>}>
        <VendasData ctx={ctx} />
      </Suspense>
    </NavApp>
  );
}

function VendasData({ ctx }: { ctx: ServerPageContextResult }) {
  return (
      <VendasView
        key={ctx.empresaSelecionada ?? "sem-empresa"}
        empresas={ctx.empresas.map((e) => ({
          id: e.id,
          cnpj: e.cnpj,
          razaoSocial: e.razaoSocial,
          empresaCodigo: e.empresaCodigo,
        }))}
        empresaInicial={ctx.empresaSelecionada}
        initialPeriod={ctx.periodo}
      />
  );
}
