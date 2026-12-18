import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import type { ResumoVendas, VendaAgrupada, ProdutoRankeado } from "@/lib/vendas";
import type { Periodo } from "@/components/date-range-filter";
import type { jsPDF } from "jspdf";

export type ModoPdf = "download" | "imprimir" | "arquivo";

interface ContextoRelatorio {
  empresaNome: string;
  quantidadeEmpresas?: number;
  cnpj?: string;
  periodo: Periodo;
  periodoComparacao?: Periodo;
  modoComparacao?: string;
}

// Cores do Padrão Corporativo Trilink Syspro
const CORES = {
  primary: [37, 99, 235] as [number, number, number], // Azul Royal #2563EB
  primaryDark: [30, 64, 175] as [number, number, number],
  dark: [30, 41, 59] as [number, number, number], // Slate 800
  muted: [100, 116, 139] as [number, number, number], // Slate 500
  border: [226, 232, 240] as [number, number, number], // Slate 200
  bgLight: [248, 250, 252] as [number, number, number], // Slate 50
  accent: [16, 185, 129] as [number, number, number], // Emerald
};

function formatarDataBR(dataIso: string): string {
  if (!dataIso) return "";
  const partes = dataIso.split("-");
  if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
  return dataIso;
}

async function carregarPdfLibs() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { jsPDF, autoTable };
}

function adicionarCabecalho(doc: jsPDF, titulo: string, contexto: ContextoRelatorio) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Barra Superior Colorida
  doc.setFillColor(...CORES.primary);
  doc.rect(0, 0, pageWidth, 5, "F");

  // Logotipo / Marca Texto
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...CORES.primaryDark);
  doc.text("TRILINK", 14, 16);

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CORES.muted);
  doc.text("SYSPRO ERP", 42, 16);

  // Linha divisória da marca
  doc.setDrawColor(...CORES.border);
  doc.line(14, 20, pageWidth - 14, 20);

  const largura = pageWidth - 28;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...CORES.dark);
  const tituloLinhas: string[] = doc.splitTextToSize(titulo, largura);
  doc.text(tituloLinhas, 14, 26);
  let y = 26 + tituloLinhas.length * 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...CORES.muted);
  const empresa = contexto.cnpj ? `Empresa: ${contexto.empresaNome} · CNPJ: ${contexto.cnpj}` : `Empresa: ${contexto.empresaNome}`;
  const linhas: string[] = doc.splitTextToSize(empresa, largura);
  doc.text(linhas, 14, y);
  y += linhas.length * 3.5;
  doc.text(`Período: ${formatarDataBR(contexto.periodo.inicial)} a ${formatarDataBR(contexto.periodo.final)}`, 14, y);
  y += 4;
  doc.text(`Gerado em: ${new Date().toLocaleString("pt-BR")}`, 14, y);
  y += 4;
  doc.line(14, y, pageWidth - 14, y);
  return y + 5;
}

function adicionarRodape(doc: jsPDF, titulo: string, contexto: ContextoRelatorio) {
  const totalPaginas = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...CORES.muted);
    if (i > 1) {
      doc.text(titulo, 14, 12, { maxWidth: pageWidth - 28 });
      doc.text(`Período: ${formatarDataBR(contexto.periodo.inicial)} a ${formatarDataBR(contexto.periodo.final)}`, 14, 24);
    }

    doc.setDrawColor(...CORES.border);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.text(
      "SysproERP Reports · Trilink Software · Relatório Gerencial Confidencial",
      14,
      pageHeight - 7,
    );
    doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - 14, pageHeight - 7, {
      align: "right",
    });
  }
}

function despacharPdf(
  doc: jsPDF,
  nomeArquivo: string,
  modo: ModoPdf,
  titulo: string,
  contexto: ContextoRelatorio,
) {
  adicionarRodape(doc, titulo, contexto);
  if (modo === "arquivo") return new File([doc.output("blob")], nomeArquivo, {type:"application/pdf"});
  if (modo === "imprimir") {
    doc.autoPrint();
    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.src = blobUrl;
    const liberar = () => { window.clearTimeout(limpeza); iframe.remove(); URL.revokeObjectURL(blobUrl); };
    iframe.addEventListener("load", () => {
      iframe.contentWindow?.addEventListener("afterprint", liberar, {once:true});
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(blobUrl, "_blank");
      }
    }, {once:true});
    const limpeza = window.setTimeout(liberar, 300_000);
    document.body.appendChild(iframe);
  } else {
    doc.save(nomeArquivo);
  }
}

/**
 * Exporta o Dashboard Executivo com KPIs e Principais Motores de Venda
 */
export async function exportarPdfDashboard({
  contexto,
  resumo,
  topProdutos,
  metricaProdutos = "faturamento",
  modo = "download",
}: {
  contexto: ContextoRelatorio;
  resumo: ResumoVendas;
  topProdutos: ProdutoRankeado[];
  metricaProdutos?: "faturamento" | "lucro";
  modo?: ModoPdf;
}) {
  const { jsPDF, autoTable } = await carregarPdfLibs();
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const inicio = adicionarCabecalho(doc, "Dashboard Executivo de Vendas", contexto);

  // Grid de KPIs Principais (3 colunas)
  const startY = inicio;
  const kpis = [
    { label: "FATURAMENTO TOTAL", valor: formatarMoeda(resumo.faturamento) },
    { label: "PEDIDOS / NOTAS", valor: formatarNumero(resumo.notas, 0) },
    { label: "TICKET MÉDIO", valor: formatarMoeda(resumo.ticketMedio) },
    { label: "SKUS / PEDIDO", valor: formatarNumero(resumo.skusPorNota, 1) },
    { label: "CLIENTES IDENTIFICADOS", valor: formatarNumero(resumo.clientesIdentificados, 0) },
    { label: "TAXA MÉDIA DESCONTO", valor: `${formatarPercentual(resumo.taxaDesconto, 1)} (${formatarMoeda(resumo.descontos)})` },
    { label: "LUCRO BRUTO", valor: resumo.faturamentoComCusto > 0 ? formatarMoeda(resumo.lucroBruto) : "Sem custo" },
    { label: "MARGEM BRUTA", valor: resumo.faturamentoComCusto > 0 ? formatarPercentual(resumo.margemBruta, 1) : "Sem custo" },
    { label: "COBERTURA DE CUSTO", valor: resumo.faturamentoComCusto > 0 ? formatarPercentual(resumo.coberturaCusto, 1) : "Sem custo" },
  ];

  const cardWidth = 58;
  const cardHeight = 15;
  const gap = 4;

  kpis.forEach((kpi, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 14 + col * (cardWidth + gap);
    const y = startY + row * (cardHeight + gap);

    doc.setFillColor(...CORES.bgLight);
    doc.setDrawColor(...CORES.border);
    doc.roundedRect(x, y, cardWidth, cardHeight, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...CORES.muted);
    doc.text(kpi.label, x + 3, y + 4.5);

    doc.setFontSize(10);
    doc.setTextColor(...CORES.dark);
    doc.text(kpi.valor, x + 3, y + 11.5);
  });

  const currentY = startY + Math.ceil(kpis.length / 3) * (cardHeight + gap) + 6;

  // Tabela: Top Produtos
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...CORES.dark);
  const rotuloMetricaProdutos = metricaProdutos === "lucro" ? "Lucro Bruto" : "Faturamento";
  doc.text(`Top Produtos por ${rotuloMetricaProdutos}`, 14, currentY);

  autoTable(doc, {
    startY: currentY + 2,
    head: [["#", "Código", "Descrição do Produto", "Qtd", rotuloMetricaProdutos, "Part. %"]],
    body: topProdutos.map((p, idx) => [
      String(idx + 1),
      p.codigo || "—",
      p.produto,
      `${formatarNumero(p.quantidade, 2)} ${p.un}`,
      formatarMoeda(p.total),
      formatarPercentual(p.percentual, 1),
    ]),
    theme: "striped",
    headStyles: {
      fillColor: CORES.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: CORES.dark,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 22, font: "courier" },
      2: { cellWidth: "auto" },
      3: { cellWidth: 22, halign: "right", font: "courier" },
      4: { cellWidth: 28, halign: "right", font: "courier", fontStyle: "bold" },
      5: { cellWidth: 20, halign: "right", font: "courier" },
    },
    margin: { top: inicio, left: 14, right: 14, bottom: 16 },
  });

  // Tabela: Departamentos e Vendedores
  const lastAutoTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  let lastY = (lastAutoTable.lastAutoTable?.finalY ?? currentY) + 8;
  if (resumo.porDepartamento.length) {
    if (lastY >= 230) { doc.addPage(); lastY = inicio; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...CORES.dark);
    doc.text("Faturamento por Departamento", 14, lastY);

    autoTable(doc, {
      startY: lastY + 2,
      head: [["Departamento", "Faturamento", "Participação %"]],
      body: resumo.porDepartamento.slice(0, 8).map((d) => [
        d.nome,
        formatarMoeda(d.total),
        formatarPercentual(d.percentual, 1),
      ]),
      theme: "striped",
      headStyles: {
        fillColor: CORES.primaryDark,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
      },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 35, halign: "right", font: "courier", fontStyle: "bold" },
        2: { cellWidth: 30, halign: "right", font: "courier" },
      },
      margin: { top: inicio, left: 14, right: 14, bottom: 16 },
    });
  }

  return despacharPdf(
    doc,
    `dashboard-executivo-${contexto.periodo.inicial}-a-${contexto.periodo.final}.pdf`,
    modo,
    "Dashboard Executivo de Vendas", contexto,
  );
}

/**
 * Exporta Relatório de Notas Fiscais Emitidas
 */
export async function exportarPdfVendas({
  contexto,
  notas,
  modo = "download",
  escopoItens,
}: {
  contexto: ContextoRelatorio;
  notas: VendaAgrupada[];
  modo?: ModoPdf;
  escopoItens?:string;
}) {
  const { jsPDF, autoTable } = await carregarPdfLibs();
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  let inicio = adicionarCabecalho(doc, escopoItens?"Itens do recorte por documento":"Relatório de Notas Fiscais Emitidas", contexto);
  if(escopoItens){doc.setFontSize(8);doc.setTextColor(...CORES.muted);const observacao=doc.splitTextToSize(escopoItens+". Valores restritos aos itens selecionados, não ao total da nota fiscal.",doc.internal.pageSize.getWidth()-28);doc.text(observacao,14,inicio);inicio+=observacao.length*4+4;}

  const totalFaturado = notas.reduce((acc, n) => acc + n.total, 0);
  const totalItens = notas.reduce((acc, n) => acc + n.quantidadeItens, 0);

  autoTable(doc, {
    startY: inicio,
    head: [["NF", "Emissão", "Empresa", "Cliente", "Cidade/UF", "Vendedor", "Forma Pagto", "Itens", escopoItens?"Valor no recorte":"Valor Total"]],
    body: notas.map((n) => [
      n.numero,
      n.emissao,
      n.empresaNome || "Principal",
      n.cliente,
      [n.cidade, n.uf].filter(Boolean).join("/"),
      n.vendedor,
      n.formaPagamento,
      formatarNumero(n.quantidadeItens, 2),
      formatarMoeda(n.total),
    ]),
    foot: [[
      "TOTAL GERAL",
      "",
      "",
      `${notas.length} notas`,
      "",
      "",
      "",
      formatarNumero(totalItens, 2),
      formatarMoeda(totalFaturado),
    ]],
    theme: "striped",
    headStyles: {
      fillColor: CORES.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    footStyles: {
      fillColor: CORES.dark,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: CORES.dark,
    },
    columnStyles: {
      0: { cellWidth: 16, font: "courier", fontStyle: "bold" },
      1: { cellWidth: 18, font: "courier" },
      2: { cellWidth: 32 },
      3: { cellWidth: "auto" },
      4: { cellWidth: 28 },
      5: { cellWidth: 26 },
      6: { cellWidth: 24 },
      7: { cellWidth: 18, halign: "right", font: "courier" },
      8: { cellWidth: 28, halign: "right", font: "courier", fontStyle: "bold" },
    },
    margin: { top: inicio, left: 14, right: 14, bottom: 16 },
  });

  return despacharPdf(
    doc,
    `vendas-syspro-${contexto.periodo.inicial}-a-${contexto.periodo.final}.pdf`,
    modo,
    "Relatório de Notas Fiscais Emitidas", contexto,
  );
}

/**
 * Exporta Relatório Analítico Genérico (Curva ABC, Vendedores, Clientes, etc.)
 */
export async function exportarPdfAnalitico({
  titulo,
  contexto,
  colunas,
  linhas,
  kpis,
  modo = "download",
  orientacao = "portrait",
  observacoes,
}: {
  titulo: string;
  contexto: ContextoRelatorio;
  colunas: string[];
  linhas: (string | number)[][];
  kpis?: { label: string; valor: string }[];
  modo?: ModoPdf;
  orientacao?: "portrait" | "landscape";
  observacoes?: string;
}) {
  if (!colunas.length || linhas.some(linha => linha.length !== colunas.length || linha.some(valor => typeof valor === "number" && !Number.isFinite(valor)))) throw new Error("Coleção de exportação inconsistente.");
  const { jsPDF, autoTable } = await carregarPdfLibs();
  const doc = new jsPDF({ orientation: orientacao, unit: "mm", format: "a4" });
  const inicio = adicionarCabecalho(doc, titulo, contexto);

  let currentY = inicio;

  if (contexto.periodoComparacao) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...CORES.muted);
    const modo = contexto.modoComparacao ? ` · ${contexto.modoComparacao}` : "";
    doc.text(
      `Comparação: ${formatarDataBR(contexto.periodoComparacao.inicial)} a ${formatarDataBR(contexto.periodoComparacao.final)}${modo}`,
      14,
      currentY,
    );
    currentY += 5;
  }

  if (observacoes) {
    doc.setFontSize(8);
    doc.setTextColor(...CORES.muted);
    const texto = doc.splitTextToSize(observacoes, doc.internal.pageSize.getWidth() - 28);
    doc.text(texto, 14, currentY);
    currentY += texto.length * 4 + 4;
  }

  if (kpis && kpis.length > 0) {
    const cardWidth = Math.min(58, (doc.internal.pageSize.getWidth() - 28 - (kpis.length - 1) * 4) / kpis.length);
    kpis.forEach((kpi, idx) => {
      const x = 14 + idx * (cardWidth + 4);
      doc.setFillColor(...CORES.bgLight);
      doc.setDrawColor(...CORES.border);
      doc.roundedRect(x, currentY, cardWidth, 14, 1.5, 1.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(...CORES.muted);
      doc.text(kpi.label, x + 3, currentY + 4.5);

      doc.setFontSize(9.5);
      doc.setTextColor(...CORES.dark);
      doc.text(kpi.valor, x + 3, currentY + 10.5);
    });
    currentY += 18;
  }

  const tabelaLarga = colunas.length > 10;

  autoTable(doc, {
    startY: currentY,
    horizontalPageBreak: orientacao === "landscape",
    horizontalPageBreakRepeat: 0,
    showHead: "everyPage",
    rowPageBreak: "avoid",
    head: [colunas],
    body: linhas,
    theme: "striped",
    headStyles: {
      fillColor: CORES.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: tabelaLarga ? 6.5 : 8,
    },
    styles: {
      fontSize: tabelaLarga ? 6.2 : 7.5,
      cellPadding: tabelaLarga ? 1.2 : 2,
      textColor: CORES.dark,
    },
    margin: { top: inicio, left: 14, right: 14, bottom: 16 },
  });

  const nomeArquivo = titulo.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "relatorio";
  return despacharPdf(
    doc,
    `${nomeArquivo}-${contexto.periodo.inicial}-a-${contexto.periodo.final}.pdf`,
    modo,
    titulo, contexto,
  );
}
