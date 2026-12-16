import { nomeArquivoRelatorio, projetarExportacaoEmpresa } from "@/lib/report-company-scope";
import { toast } from "sonner";
import { ExportDropdown } from "@/components/export-dropdown";
import { exportarParaCSV } from "@/lib/exportar-csv";
import type { exportarPdfAnalitico } from "@/lib/pdf-export";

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
  const nomeArquivo = nomeArquivoRelatorio(titulo, contexto.empresaNome, contexto.cnpj, contexto.periodo.inicial, contexto.periodo.final);
  const projetar = (dados: Linhas) => {
    if (!dados.length || (quantidade !== undefined && dados.length !== quantidade) || dados.some(l => l.length !== colunas.length || l.some(v => typeof v !== "string" && (typeof v !== "number" || !Number.isFinite(v))))) throw new Error("Coleção inconsistente");
    return projetarExportacaoEmpresa(colunas, dados, contexto.quantidadeEmpresas);
  };
  const metadados = [
    ...(contexto.quantidadeEmpresas === 1 ? [] : [["Empresa / escopo", contexto.empresaNome]]),
    ["Período inicial", contexto.periodo.inicial], ["Período final", contexto.periodo.final],
    ...(contexto.periodoComparacao ? [["Comparação inicial", contexto.periodoComparacao.inicial], ["Comparação final", contexto.periodoComparacao.final], ["Modo de comparação", contexto.modoComparacao ?? ""]] : []),
  ];
  function tabular(dados: Linhas, incluirObservacoes = false) {
    const projecao = projetar(dados);
    const campos = [...metadados, ...(incluirObservacoes && observacoes ? [["Observações", observacoes]] : [])];
    return { colunas: [...projecao.colunas, ...campos.map(c=>c[0])], linhas: projecao.linhas.map(l=>[...l,...campos.map(c=>c[1])]) };
  }
  async function pdf(modo: "download" | "imprimir" | "arquivo") {
    try {
      const dados = projetar(coletar());
      const { exportarPdfAnalitico } = await import("@/lib/pdf-export");
      return await exportarPdfAnalitico({
        titulo,
        contexto,
        colunas: dados.colunas,
        linhas: dados.linhas,
        observacoes,
        modo,
        orientacao: dados.colunas.length > 6 ? "landscape" : "portrait",
      });
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente novamente.");
    }
  }
  async function excel() {
    try {
      const dados = tabular(obterLinhasExcel ? obterLinhasExcel() : coletar(), true);
      const { exportarParaXlsx } = await import("@/lib/exportar-xlsx");
      exportarParaXlsx(nomeArquivo, dados.colunas, dados.linhas);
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
          const dados = tabular(coletar());
          exportarParaCSV(nomeArquivo, dados.colunas, dados.linhas);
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
