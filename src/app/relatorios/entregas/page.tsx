import { NavApp } from "@/components/nav-app";
import { EntregasView } from "@/components/entregas-view";
import { erroPeriodo } from "@/lib/periodo";
import { requireAuth } from "@/lib/server-auth";

export default async function RelatorioEntregasPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; periodoInicial?: string; periodoFinal?: string }>;
}) {
  const { empresas } = await requireAuth("entregas:visualizar");
  const { empresa, periodoInicial, periodoFinal } = await searchParams;
  const periodo = { inicial: periodoInicial ?? "", final: periodoFinal ?? "" };
  const empresaSelecionada =
    empresa && empresas.some((item) => item.id === empresa)
      ? empresa
      : (empresas[0]?.id ?? "");
  const empresaAtual = empresas.find((item) => item.id === empresaSelecionada);

  return (
    <NavApp empresaSelecionada={empresaSelecionada}>
      <EntregasView
        key={empresaSelecionada}
        empresaId={empresaSelecionada}
        periodoInicial360={erroPeriodo(periodo) ? undefined : periodo}
        empresaNome={empresaAtual?.razaoSocial ?? "Empresa"}
      />
    </NavApp>
  );
}
