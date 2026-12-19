import { NavApp } from "@/components/nav-app";
import { TitulosView } from "@/components/titulos-view";
import { erroPeriodoSemLimite } from "@/lib/periodo";
import { requireAuth } from "@/lib/server-auth";

export default async function ContasReceberPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; periodoInicial?: string; periodoFinal?: string }>;
}) {
  const { empresas } = await requireAuth("relatorios:visualizar");
  const { empresa, periodoInicial, periodoFinal } = await searchParams;
  const periodo = { inicial: periodoInicial ?? "", final: periodoFinal ?? "" };
  const empresaSelecionada =
    empresa && empresas.some((item) => item.id === empresa) ? empresa : (empresas[0]?.id ?? "");

  return (
    <NavApp empresaSelecionada={empresaSelecionada}>
      <TitulosView key={empresaSelecionada} empresaId={empresaSelecionada} categoria="receber" periodoInicial={erroPeriodoSemLimite(periodo) ? undefined : periodo} />
    </NavApp>
  );
}
