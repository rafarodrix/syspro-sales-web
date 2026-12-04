import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NavApp } from "@/components/nav-app";
import { VendasView } from "@/components/vendas-view";
import { resolveServerPageContext, carregarVendasContexto, type ServerPageContextResult } from "@/lib/server-page-context";

export default async function VendasPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string }>;
}) {
  const ctx = await resolveServerPageContext({
    permissao: "vendas:visualizar",
    semVendas: true,
    searchParams: searchParams as Promise<{ empresa?: string; aba?: string }>,
  });

  return (
    <NavApp empresaSelecionada={ctx.empresaSelecionada}>
      <Suspense key={JSON.stringify([ctx.empresaSelecionada, ctx.abaParam, ctx.periodo, ctx.periodoAnterior, ctx.modoComparacao])} fallback={<section aria-busy="true" className="space-y-3"><p role="status" className="text-sm text-muted-foreground">Consultando dados da empresa selecionada...</p><Skeleton className="h-24" /><Skeleton className="h-64" /></section>}>
        <VendasData ctx={ctx} />
      </Suspense>
    </NavApp>
  );
}

async function VendasData({ ctx }: { ctx: ServerPageContextResult }) {
  ctx = await carregarVendasContexto(ctx);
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
        initialVendas={ctx.vendas}
        initialError={ctx.erroInicial}
      />
  );
}
