import { toast } from "sonner";
import { ExportDropdown } from "@/components/export-dropdown";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { exportarPdfAnalitico } from "@/lib/pdf-export";

export type ContextoExportacao = Parameters<
  typeof exportarPdfAnalitico
>[0]["contexto"];

interface Props {
  titulo: string;
  /** Saídas específicas da tela, exibidas no mesmo menu de exportação. */
  extras?: import("@/components/export-dropdown").ExportExtra[];
  contexto: ContextoExportacao;
  colunas: string[];
  linhas?: (string | number)[][];
  quantidade?: number;
  obterLinhas?: () => (string | number)[][];
  observacoes?: string;
  /** Rótulo curto para caber na barra em uma linha. */
  rotulo?: string;
}

/** Recebe a coleção filtrada completa, independentemente da página da tabela. */
export function ExportarVisao({
  titulo,
  extras,
  contexto,
  colunas,
  linhas,
  quantidade,
  obterLinhas,
  observacoes,
  rotulo = "Exportar esta visão",
}: Props) {
  const coletar = () => obterLinhas ? obterLinhas() : linhas ?? [];
  async function pdf(modo: "download" | "imprimir") {
    try {
      await exportarPdfAnalitico({
        titulo,
        contexto,
        colunas,
        linhas: coletar(),
        observacoes,
        modo,
        orientacao: colunas.length > 6 ? "landscape" : "portrait",
      });
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente novamente.");
    }
  }
  return (
    <ExportDropdown
      extras={extras}
      label={rotulo}
      disabled={(quantidade ?? linhas?.length ?? 0) === 0}
      onExportarCsv={() => {
        exportarParaCSV(
          `${titulo}-${contexto.periodo.inicial}-a-${contexto.periodo.final}`,
          [
            ...colunas,
            "Empresa / escopo",
            "Período inicial",
            "Período final",
            "Comparação inicial",
            "Comparação final",
            "Modo de comparação",
          ],
          coletar().map((linha) => [
            ...linha,
            contexto.empresaNome,
            contexto.periodo.inicial,
            contexto.periodo.final,
            contexto.periodoComparacao?.inicial ?? "",
            contexto.periodoComparacao?.final ?? "",
            contexto.modoComparacao ?? "",
          ]),
        );
        toast.success("CSV da visão filtrada gerado.");
      }}
      onExportarPdf={() => pdf("download")}
      onImprimir={() => pdf("imprimir")}
    />
  );
}
