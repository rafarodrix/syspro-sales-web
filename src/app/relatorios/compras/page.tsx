import { ComprasView } from "@/components/compras-view";
import { NavApp } from "@/components/nav-app";
import { erroPeriodo } from "@/lib/periodo";
import { requireAuth } from "@/lib/server-auth";

export default async function RelatorioComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; periodoInicial?: string; periodoFinal?: string }>;
}) {
  const { empresas } = await requireAuth("compras:visualizar");
  const { empresa, periodoInicial, periodoFinal } = await searchParams;
  const periodo = { inicial: periodoInicial ?? "", final: periodoFinal ?? "" };
  const empresaSelecionada =
    empresa && empresas.some((item) => item.id === empresa)
      ? empresa
      : (empresas[0]?.id ?? "");
  const empresaAtual = empresas.find((item) => item.id === empresaSelecionada);

  return (
    <NavApp empresaSelecionada={empresaSelecionada}>
      <ComprasView
        key={empresaSelecionada}
        empresaId={empresaSelecionada}
        periodoInicial360={erroPeriodo(periodo) ? undefined : periodo}
        empresaNome={
          empresaAtual?.razaoSocial ?? "Empresa"
        }
        coberturaAlvoInicial={empresaAtual?.coberturaCompraDias ?? 30}
        grupoEstoquePadrao={empresaAtual?.grupoEstoquePadrao ?? "GERAL"}
      />
    </NavApp>
  );
}
