import { prepararPesquisa } from "@/lib/global-search";
import { ReportIndicators } from "./report-indicators";
import { identidadeVendedor } from "@/lib/report-commercial-identity";
import { ReportTable, ReportTableFrame } from "./report-table";
import { useReportContext } from "./report-context";
import { useMemo } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { toast } from "sonner";
import { SeletorMultiplo } from "./seletor-multiplo";
import type { VendaAgrupada } from "@/lib/vendas";
import { formatarDataInputParaBR, paraNumero, valorItem } from "@/lib/vendas";
import { ExportarVisao, type ContextoExportacao } from "./exportar-visao";

type DimensaoNota = "vendedor" | "cliente" | "cidade";

// Conserva as chaves persistidas antes de separar o nome do arquivo da identidade.
const IDS_TABELA_NOTAS: Record<DimensaoNota, string> = {
  vendedor: "vendas-analitico-vendedor", cliente: "notas-analitico", cidade: "vendas-analitico-cidade",
};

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
  mostrarIndicadores?: boolean;
  expandirItens?: boolean;
  busca?: string;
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
  mostrarIndicadores = true,
  expandirItens = false,
  busca = "",
}: VisaoAnaliticaNotasProps) {
  const contextoRelatorio = useReportContext();
  const contextoExportacao = contextoRecebido ?? contextoRelatorio?.contexto;
  const rotulos = useMemo(() => new Map(notas.map(nota => [
    chaveDimensaoNota(nota,dimensaoChave),
    dimensaoChave === "vendedor" && contextoExportacao?.quantidadeEmpresas !== 1 ? `${nota.vendedor} · ${nota.empresaNome ?? nota.itens[0].empresa_codigo}` : dimensaoChave==="cidade" ? `${nota.cidade} / ${nota.uf}` : String(nota[dimensaoChave]).trim()
  ])), [notas, dimensaoChave, contextoExportacao?.quantidadeEmpresas]);
  const valoresDisponiveis = useMemo(() => [...rotulos.keys()].sort((a,b)=>(rotulos.get(a)??a).localeCompare(rotulos.get(b)??b,"pt-BR")), [rotulos]);
  const notasFiltradas = useMemo(() => {
    const conjunto = new Set(selecionados);
    const corresponde = prepararPesquisa(busca);
    return notas.filter(nota => (!conjunto.size || conjunto.has(chaveDimensaoNota(nota, dimensaoChave))) &&
      corresponde([nota.numero, nota.cliente, nota.vendedor, nota.cidade, nota.uf, nota.empresaNome, nota.modelo].map(valor => ({ valor }))));
  }, [notas, selecionados, dimensaoChave, busca]);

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

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
      {mostrarIndicadores && <ReportIndicators itens={[
        {rotulo:"Valor líquido do recorte",valor:formatarMoeda(notasFiltradas.reduce((soma,n)=>soma+n.total,0)),definicao:"Valor líquido dos documentos após filtros da visão, antes da paginação."},
        {rotulo:"Documentos",valor:formatarNumero(notasFiltradas.length,0),definicao:"Quantidade de documentos no recorte."},
        {rotulo:"Ticket médio",valor:notasFiltradas.length ? formatarMoeda(notasFiltradas.reduce((soma,n)=>soma+n.total,0)/notasFiltradas.length) : "—",definicao:"Valor líquido do recorte dividido pela quantidade de documentos."},
      ]}/>}
      {!ocultarNavegacao && <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" className="min-h-11 gap-1 text-xs sm:min-h-9" onClick={onVoltar}>
          <ArrowLeft className="size-3.5" aria-hidden/> Voltar ao sintético
        </Button>
        <SeletorMultiplo valores={valoresDisponiveis} rotulos={rotulos} selecionados={selecionados}
          onChange={onSelecionadosChange} rotulo={dimensaoRotulo}/>
      </div>}
      {!contextoRelatorio && (contextoExportacao ? <ExportarVisao titulo={`${dimensaoRotulo} - Notas detalhadas`} contexto={contextoExportacao}
        colunas={["Cliente","NF","Modelo","Emissão","Empresa",dimensaoRotulo,"Cidade","SKUs distintos","Bruto","Desconto","Líquido"]}
        linhas={notasFiltradas.map(nota => {const v=valoresDaNota(nota);return [nota.cliente,nota.numero,nota.modelo,nota.emissao,nota.empresaNome??"—",String(nota[dimensaoChave]),nota.cidade,skusDaNota(nota),formatarMoeda(v.bruto),formatarMoeda(v.desconto),formatarMoeda(v.liquido)];})}/>
        : <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9" onClick={exportarCsv} disabled={!notasFiltradas.length}><Download className="size-4" aria-hidden/> CSV</Button>)}
      <ReportTable<VendaAgrupada> preencherAltura caption={`Notas por ${dimensaoRotulo.toLowerCase()}`} preferenceId={IDS_TABELA_NOTAS[dimensaoChave]}
        data={notasFiltradas} rowKey={nota=>nota.id} label="notas" controlesTabela listaDisponivel
        hiddenColumnIds={["modelo","uf","skus","bruto"]}
        unavailableColumnIds={dimensaoTemColunaPropria || dimensaoChave === "cliente" || dimensaoChave === "cidade" ? ["dimensao"] : []}
        columns={[
          {id:"numero",header:"NF",kind:"name",value:n=>n.numero,cell:n=>n.numero},
          {id:"emissao",header:"Emissão",kind:"date",value:n=>n.emissao,cell:n=>formatarDataInputParaBR(n.emissao)},
          {id:"modelo",header:"Modelo",kind:"name",value:n=>n.modelo,cell:n=>n.modelo},
          {id:"empresa",header:"Empresa",kind:"name",value:n=>n.empresaNome??"",cell:n=>n.empresaNome??"—"},
          {id:"dimensao",header:dimensaoRotulo,kind:"name",value:n=>String(n[dimensaoChave]),cell:n=>String(n[dimensaoChave])},
          {id:"cliente",header:"Cliente",kind:"name",value:n=>n.cliente,cell:n=>n.cliente},
          {id:"cidade",header:"Cidade",kind:"name",value:n=>n.cidade,cell:n=>n.cidade||"—"},
          {id:"uf",header:"UF",kind:"name",value:n=>n.uf,cell:n=>n.uf||"—"},
          {id:"skus",header:"SKUs distintos",kind:"number",value:skusDaNota,cell:n=>formatarNumero(skusDaNota(n),0)},
          {id:"bruto",header:"Valor bruto",kind:"currency",value:n=>valoresDaNota(n).bruto,cell:n=>formatarMoeda(valoresDaNota(n).bruto)},
          {id:"desconto",header:"Desconto",kind:"currency",value:n=>valoresDaNota(n).desconto,cell:n=>formatarMoeda(valoresDaNota(n).desconto)},
          {id:"liquido",header:"Valor líquido",kind:"currency",value:n=>n.total,cell:n=>formatarMoeda(n.total)}
        ]}
        resumo={linhas=>{const t=linhas.reduce((s,n)=>{const v=valoresDaNota(n);return {bruto:s.bruto+v.bruto,desconto:s.desconto+v.desconto,liquido:s.liquido+v.liquido};},{bruto:0,desconto:0,liquido:0});return {label:`${linhas.length} notas`,itens:[{rotulo:"Bruto",valor:formatarMoeda(t.bruto)},{rotulo:"Desconto",valor:formatarMoeda(t.desconto)},{rotulo:"Líquido",valor:formatarMoeda(t.liquido)}]};}}
        detalhePrimeiraColuna detalheEm="dialog"
        tituloDetalhe={nota=>`Itens da nota ${nota.numero}`}
        renderDetalhe={expandirItens ? nota=><ReportTableFrame label={`Produtos da nota ${nota.numero}`}>
                      <thead><tr className="text-left"><th className="p-2">Código</th><th className="p-2">Produto</th><th className="p-2 text-right">Quantidade</th><th className="p-2">Unidade</th><th className="p-2 text-right">Desconto</th><th className="p-2 text-right">Total</th></tr></thead>
                      <tbody>{nota.itens.map((item, indice) => <tr key={indice}><td className="p-2">{item.produto_codigo_auxiliar || "—"}</td><td className="p-2">{item.produto_descricao}</td><td className="p-2 text-right">{formatarNumero(paraNumero(item.produto_qtde), 2)}</td><td className="p-2">{item.produto_un}</td><td className="p-2 text-right">{formatarMoeda(paraNumero(item.produto_vlr_desconto))}</td><td className="p-2 text-right">{formatarMoeda(valorItem(item))}</td></tr>)}</tbody>
                    </ReportTableFrame> : undefined}
      />
    </div>
  );
}
