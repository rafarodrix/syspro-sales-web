import { identidadeVendedor } from "@/lib/report-commercial-identity";
import { ReportTableFrame } from "./report-table";
import { useReportContext } from "./report-context";
import { Fragment, useMemo, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { TablePagination } from "@/components/table-pagination";
import { toast } from "sonner";
import { SeletorMultiplo } from "./seletor-multiplo";
import type { VendaAgrupada } from "@/lib/vendas";
import { formatarDataInputParaBR, paraNumero, valorItem } from "@/lib/vendas";
import { ExportarVisao, type ContextoExportacao } from "./exportar-visao";

type DimensaoNota = "vendedor" | "cliente" | "cidade";

function chaveDimensaoNota(nota:VendaAgrupada,dimensao:DimensaoNota) {
  if(dimensao==="vendedor") return identidadeVendedor(nota.itens[0]);
  if(dimensao==="cidade") return JSON.stringify([nota.cidade.trim(),nota.uf.trim()]);
  return String(nota[dimensao]).trim();
}

interface VisaoAnaliticaNotasProps {
  /** Notas do período agrupadas por NF. */
  notas: VendaAgrupada[];
  /** Campo da nota usado como dimensão de filtro (ex.: vendedor). */
  dimensaoChave: DimensaoNota;
  /** Rótulo da dimensão para a interface. */
  dimensaoRotulo: string;
  /** Valores selecionados (array vazio = todos). Controlado pela aba. */
  selecionados: string[];
  onSelecionadosChange: (selecionados: string[]) => void;
  /** Se a dimensão tem coluna própria fixa na grade (cliente) — evita nome duplicado. */
  dimensaoTemColunaPropria?: boolean;
  /** Nome do arquivo CSV gerado. */
  nomeCsvBase?: string;
  onVoltar: () => void;
  contextoExportacao?: ContextoExportacao;
  ocultarNavegacao?: boolean;
  expandirItens?: boolean;
}

interface ValoresNota {
  bruto: number;
  desconto: number;
  liquido: number;
}

function skusDaNota(nota: VendaAgrupada): number {
  return new Set(
    nota.itens.map(
      (item) =>
        `${String(item.produto_id ?? "").trim()}|${item.produto_descricao?.trim() ?? ""}`,
    ),
  ).size;
}

function valoresDaNota(nota: VendaAgrupada): ValoresNota {
  let bruto = 0;
  let desconto = 0;
  for (const item of nota.itens) {
    bruto += paraNumero(item.produto_vlr_total_item);
    desconto += paraNumero(item.produto_vlr_desconto);
  }
  return { bruto, desconto, liquido: nota.total };
}

/**
 * Visão analítica: os mesmos dados do ranking, porém no nível da nota/NF,
 * com filtro múltiplo por uma dimensão (vendedor, cliente, cidade...) e
 * os valores bruto, desconto e líquido de cada documento.
 */
export function VisaoAnaliticaNotas({
  notas,
  dimensaoChave,
  dimensaoRotulo,
  selecionados,
  onSelecionadosChange,
  dimensaoTemColunaPropria = false,
  nomeCsvBase = "notas-analitico",
  onVoltar,
  contextoExportacao: contextoRecebido,
  ocultarNavegacao = false,
  expandirItens = false,
}: VisaoAnaliticaNotasProps) {
  const contextoRelatorio = useReportContext();
  const contextoExportacao = contextoRecebido ?? contextoRelatorio?.contexto;
  const [notaAberta, setNotaAberta] = useState<string | null>(null);
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState(25);

  const rotulos = useMemo(() => new Map(notas.map(nota => [
    chaveDimensaoNota(nota,dimensaoChave),
    dimensaoChave === "vendedor" && contextoExportacao?.quantidadeEmpresas !== 1 ? `${nota.vendedor} · ${nota.empresaNome ?? nota.itens[0].empresa_codigo}` : dimensaoChave==="cidade" ? `${nota.cidade} / ${nota.uf}` : String(nota[dimensaoChave]).trim()
  ])), [notas, dimensaoChave, contextoExportacao?.quantidadeEmpresas]);
  const valoresDisponiveis = useMemo(() => [...rotulos.keys()].sort((a,b)=>(rotulos.get(a)??a).localeCompare(rotulos.get(b)??b,"pt-BR")), [rotulos]);
  const notasFiltradas = useMemo(() => {
    if (!selecionados.length) return notas;
    const conjunto = new Set(selecionados);
    return notas.filter(nota => conjunto.has(chaveDimensaoNota(nota,dimensaoChave)));
  }, [notas, selecionados, dimensaoChave]);

  const totais = useMemo(() => {
    let bruto = 0;
    let liquido = 0;
    let desconto = 0;
    for (const nota of notasFiltradas) {
      const valores = valoresDaNota(nota);
      bruto += valores.bruto;
      desconto += valores.desconto;
      liquido += valores.liquido;
    }
    return { bruto, desconto, liquido };
  }, [notasFiltradas]);

  const totalPaginas = Math.max(1, Math.ceil(notasFiltradas.length / itensPorPagina));
  const paginaAtualSegura = Math.min(paginaAtual, totalPaginas);
  const notasPaginadas = notasFiltradas.slice(
    (paginaAtualSegura - 1) * itensPorPagina,
    paginaAtualSegura * itensPorPagina,
  );

  function exportarCsv() {
    const colunas = [
      "NF",
      "Emissão",
      dimensaoRotulo,
      "Cliente",
      "Cidade",
      "SKUs distintos",
      "Valor Bruto",
      "Desconto",
      "Valor Líquido",
    ];
    const linhas = notasFiltradas.map((nota) => {
      const valores = valoresDaNota(nota);
      return [
        nota.numero,
        nota.emissao,
        String(nota[dimensaoChave]),
        nota.cliente,
        nota.cidade,
        skusDaNota(nota),
        formatarMoeda(valores.bruto),
        formatarMoeda(valores.desconto),
        formatarMoeda(valores.liquido),
      ];
    });
    const sufixo = selecionados.length === 0 || selecionados.length > 3 ? "selecionados" : selecionados.join("-");
    exportarParaCSV(`${nomeCsvBase}-${sufixo}-${new Date().toISOString().slice(0, 10)}`, colunas, linhas);
    toast.success("CSV analítico gerado com sucesso!");
  }

  const exibirColunaDimensao = !dimensaoTemColunaPropria && selecionados.length !== 1;
  const colSpan = 8 + (exibirColunaDimensao ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Cabeçalho da visão analítica */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/25 p-2.5">
        {!ocultarNavegacao ? <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 text-xs font-semibold"
            onClick={onVoltar}
          >
            <ArrowLeft className="size-3.5" />
            Voltar ao sintético
          </Button>

          <SeletorMultiplo
            valores={valoresDisponiveis}
            rotulos={rotulos}
            selecionados={selecionados}
            onChange={(proximos) => {
              onSelecionadosChange(proximos);
              setPaginaAtual(1);
            }}
            rotulo={dimensaoRotulo}
          />
        </div> : null}

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1.5 px-2.5 py-1 font-mono text-[11px]">
            <span className="text-muted-foreground">Bruto</span> {formatarMoeda(totais.bruto)}
            <span className="text-rose-500">· Desc. {formatarMoeda(totais.desconto)}</span>
            <span className="font-bold text-foreground">· Líq. {formatarMoeda(totais.liquido)}</span>
          </Badge>
          {contextoExportacao ? <ExportarVisao titulo={`${dimensaoRotulo} - Notas detalhadas`} contexto={contextoExportacao}
            colunas={["Cliente", "NF", "Modelo", "Emissão", "Empresa", "Cidade", "SKUs distintos", "Bruto", "Desconto", "Líquido"]}
            linhas={notasFiltradas.map((nota) => { const valores = valoresDaNota(nota); return [nota.cliente, nota.numero, nota.modelo, nota.emissao, nota.empresaNome ?? "—", nota.cidade, skusDaNota(nota), formatarMoeda(valores.bruto), formatarMoeda(valores.desconto), formatarMoeda(valores.liquido)]; })}
          /> : <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 text-xs font-semibold"
            onClick={exportarCsv}
            disabled={notasFiltradas.length === 0}
          >
            <Download className="size-3.5" />
            CSV
          </Button>}
        </div>
      </div>

      {/* Grade analítica: uma linha por nota */}
      <ReportTableFrame>
          <thead>
            <tr className="border-b bg-muted/40 text-left font-bold text-muted-foreground">
              <th className="p-3">NF</th>
              <th className="p-3">Emissão</th>
              {exibirColunaDimensao && <th className="p-3">{dimensaoRotulo}</th>}
              <th className="p-3">Cliente</th>
              <th className="p-3">Cidade</th>
              <th className="p-3 text-right">SKUs distintos</th>
              <th className="p-3 text-right">Valor Bruto</th>
              <th className="p-3 text-right">Desconto</th>
              <th className="p-3 text-right">Valor Líquido</th>
            </tr>
          </thead>
          <tbody>
            {notasPaginadas.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="p-6 text-center text-muted-foreground">
                  Nenhuma nota encontrada para o filtro atual.
                </td>
              </tr>
            ) : (
              notasPaginadas.map((nota) => {
                const valores = valoresDaNota(nota);
                return (
                  <Fragment key={nota.id}><tr className="border-b last:border-0 hover:bg-muted/20">
                    <td className="p-3 font-mono font-semibold text-foreground">{expandirItens ? <Button variant="link" size="sm" aria-label={`Itens da nota ${nota.numero}`} aria-expanded={notaAberta === nota.id} onClick={() => setNotaAberta(notaAberta === nota.id ? null : nota.id)}>{nota.numero}</Button> : nota.numero}</td>
                    <td className="whitespace-nowrap p-3 text-muted-foreground">{formatarDataInputParaBR(nota.emissao)}</td>
                    {exibirColunaDimensao && (
                      <td className="p-3 font-medium">{String(nota[dimensaoChave])}</td>
                    )}
                    <td className="max-w-52 truncate p-3 font-medium" title={nota.cliente}>
                      {nota.cliente}
                    </td>
                    <td className="p-3 text-muted-foreground">{nota.cidade || "—"}</td>
                    <td className="p-3 text-right font-mono">{skusDaNota(nota)}</td>
                    <td className="p-3 text-right font-mono text-muted-foreground">{formatarMoeda(valores.bruto)}</td>
                    <td className="p-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      {formatarMoeda(valores.desconto)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold">{formatarMoeda(valores.liquido)}</td>
                  </tr>
                  {expandirItens && notaAberta === nota.id ? <tr><td colSpan={colSpan} className="bg-muted/20 p-3">
                    <table className="w-full text-xs" aria-label={`Produtos da nota ${nota.numero}`}>
                      <thead><tr className="text-left"><th className="p-2">Código</th><th className="p-2">Produto</th><th className="p-2 text-right">Quantidade</th><th className="p-2">Unidade</th><th className="p-2 text-right">Desconto</th><th className="p-2 text-right">Total</th></tr></thead>
                      <tbody>{nota.itens.map((item, indice) => <tr key={indice}><td className="p-2">{item.produto_codigo_auxiliar || "—"}</td><td className="p-2">{item.produto_descricao}</td><td className="p-2 text-right">{formatarNumero(paraNumero(item.produto_qtde), 2)}</td><td className="p-2">{item.produto_un}</td><td className="p-2 text-right">{formatarMoeda(paraNumero(item.produto_vlr_desconto))}</td><td className="p-2 text-right">{formatarMoeda(valorItem(item))}</td></tr>)}</tbody>
                    </table>
                  </td></tr> : null}</Fragment>
                );
              })
            )}
          </tbody>
        </ReportTableFrame>

      <TablePagination
        paginaAtual={paginaAtualSegura}
        totalItens={notasFiltradas.length}
        itensPorPagina={itensPorPagina}
        onPaginaChange={setPaginaAtual}
        onItensPorPaginaChange={(valor) => {
          setItensPorPagina(valor);
          setPaginaAtual(1);
        }}
        labelItens="notas"
      />
    </div>
  );
}
