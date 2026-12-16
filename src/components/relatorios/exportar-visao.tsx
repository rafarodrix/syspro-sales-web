import { toast } from "sonner";
import { ExportDropdown } from "@/components/export-dropdown";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { exportarPdfAnalitico } from "@/lib/pdf-export";

export type ContextoExportacao = Parameters<
  typeof exportarPdfAnalitico
>[0]["contexto"];

interface BaseProps {
  titulo: string;
  /** Saídas específicas da tela, exibidas no mesmo menu de exportação. */
  extras?: import("@/components/export-dropdown").ExportExtra[];
  contexto: ContextoExportacao;
  colunas: string[];
  observacoes?: string;
  obterLinhasExcel?: () => (string | number)[][];
  /** Rótulo curto para caber na barra em uma linha. */
  rotulo?: string;
}

type Linhas = (string | number)[][];
type Props = BaseProps & (
  | { linhas: Linhas; quantidade?: never; obterLinhas?: never }
  | { linhas?: never; quantidade: number; obterLinhas: () => Linhas }
);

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
  obterLinhasExcel,
  rotulo = "Exportar",
}: Props) {
  const coletar = () => {
    const resultado = obterLinhas ? obterLinhas() : linhas;
    if (!colunas.length || !resultado?.length || (quantidade !== undefined && resultado.length !== quantidade) || resultado.some(linha => linha.length !== colunas.length || linha.some(valor => typeof valor !== "string" && (typeof valor !== "number" || !Number.isFinite(valor))))) {
      throw new Error("Coleção de exportação inconsistente");
    }
    return resultado;
  };
  async function pdf(modo: "download" | "imprimir" | "arquivo") {
    try {
      return await exportarPdfAnalitico({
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
  async function excel() {
    try {
      const dados = obterLinhasExcel ? obterLinhasExcel() : coletar();
      if (!dados.length || (quantidade !== undefined && dados.length !== quantidade)) throw new Error("Coleção inconsistente");
      const { exportarParaXlsx } = await import("@/lib/exportar-xlsx");
      exportarParaXlsx(
        `${titulo}-${contexto.periodo.inicial}-a-${contexto.periodo.final}`,
        [...colunas, "Empresa / escopo", "Período inicial", "Período final", "Comparação inicial", "Comparação final", "Modo de comparação", "Observações"],
        dados.map(linha => [...linha, contexto.empresaNome, contexto.periodo.inicial, contexto.periodo.final, contexto.periodoComparacao?.inicial ?? "", contexto.periodoComparacao?.final ?? "", contexto.modoComparacao ?? "", observacoes ?? ""]),
      );
      toast.success("Excel gerado.");
    } catch { toast.error("Falha ao gerar Excel."); }
  }
  return (
    <ExportDropdown
      extras={[{id:"xlsx",titulo:"Excel (.xlsx)",descricao:"",onSelect:()=>void excel()}, ...(extras ?? [])]}
      label={rotulo}
      disabled={(quantidade ?? linhas?.length ?? 0) === 0}
      onExportarCsv={() => {
        try {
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
          toast.success("CSV gerado.");
        } catch {
          toast.error("Não foi possível gerar o CSV. Tente novamente.");
        }
      }}
      prepararPdf={()=>pdf("arquivo")}
      chaveExportacao={JSON.stringify([titulo,contexto,colunas,quantidade ?? linhas?.length])}
      onImprimir={() => pdf("imprimir")}
    />
  );
}
