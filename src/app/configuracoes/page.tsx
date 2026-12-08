import { PageHeader } from "@/components/ui/page-header";
import { NavApp } from "@/components/nav-app";
import { ConfiguracaoClient } from "@/components/configuracao-client";
import { prisma } from "@/lib/database";
import { requireAuth } from "@/lib/server-auth";

export default async function ConfiguracoesPage() {
  await requireAuth("configuracoes:gerenciar");

  const [empresas, grupos] = await Promise.all([
    prisma.empresa.findMany({ orderBy: { razaoSocial: "asc" }, include: { grupo: true } }),
    prisma.grupoSyspro.findMany({ orderBy: { nome: "asc" } }),
  ]);

  return (
    <NavApp>
      <div className="min-w-0 space-y-4">
        <PageHeader titulo="Configurações" />
        <ConfiguracaoClient
          grupos={grupos.map((g) => ({ id: g.id, nome: g.nome, baseUrl: g.baseUrl, useIis: g.useIis }))}
          empresas={empresas.map((e) => ({
            id: e.id,
            cnpj: e.cnpj,
            razaoSocial: e.razaoSocial,
            empresaCodigo: e.empresaCodigo,
            ativa: e.ativa,
            sysproBaseUrl: e.sysproBaseUrl ?? "",
            sysproUseIis: e.sysproUseIis,
            tokenConfigurado: Boolean(e.tokenCifrado?.trim() || e.sysproToken?.trim()),
            grupoId: e.grupoId,
            grupoNome: e.grupo?.nome ?? null,
            grupoBaseUrl: e.grupo?.baseUrl ?? null,
            grupoUseIis: e.grupo?.useIis ?? null,
            baseUrlOverride: e.baseUrlOverride,
            useIisOverride: e.useIisOverride,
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
