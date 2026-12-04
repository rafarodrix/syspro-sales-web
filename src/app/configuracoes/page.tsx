import { PageHeader } from "@/components/ui/page-header";
import { NavApp } from "@/components/nav-app";
import { ConfiguracaoClient } from "@/components/configuracao-client";
import { prisma } from "@/lib/database";
import { requireAuth } from "@/lib/server-auth";

export default async function ConfiguracoesPage() {
  await requireAuth("configuracoes:gerenciar");

  const empresas = await prisma.empresa.findMany({
    orderBy: { razaoSocial: "asc" },
  });

  return (
    <NavApp>
      <div className="space-y-6">
        <PageHeader titulo="Configurações" meta="Empresas, integrações Syspro e parâmetros de estoque." />
        <ConfiguracaoClient
          empresas={empresas.map((e) => ({
            id: e.id,
            cnpj: e.cnpj,
            razaoSocial: e.razaoSocial,
            empresaCodigo: e.empresaCodigo,
            ativa: e.ativa,
            sysproBaseUrl: e.sysproBaseUrl || "http://localhost:8080",
            sysproUseIis: e.sysproUseIis,
            tokenConfigurado: Boolean(e.sysproToken?.trim()),
            coberturaCriticaDias: e.coberturaCriticaDias,
            coberturaAtencaoDias: e.coberturaAtencaoDias,
            coberturaExcessoDias: e.coberturaExcessoDias,
            coberturaCompraDias: e.coberturaCompraDias,
            grupoEstoquePadrao: e.grupoEstoquePadrao,
          }))}
        />
      </div>
    </NavApp>
  );
}
