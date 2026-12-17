import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { gerarXlsx } from "./exportar-xlsx";
import { linhasExportacaoRelatorio } from "./report-table-export";
import { formatarMoeda } from "./formatters";
import { renderReportTableModel } from "./report-table-test-support";
import { reportColumnDefs, reportFeatures } from "./report-table-model";
import { prepararArquivoCsv } from "./exportar-csv";
import { exportarPdfAnalitico } from "./pdf-export";

describe("exportação integral do ReportTable", () => {
  const rows = Array.from({length: 32}, (_, i) => ({ nome: "Produto " + (i+1), valor: i + 0.5, codigo: "000" + i }));
  const columns = [
    {value: (r: typeof rows[number]) => r.codigo},
    {value: (r: typeof rows[number]) => r.valor, kind:"currency"},
  ];
  it("mantém ordem, quantidade, códigos e números brutos no XLSX", () => {
    const sorted = [...rows].reverse();
    const linhas = linhasExportacaoRelatorio(sorted, columns, true);
    expect(linhas).toHaveLength(32);
    expect(linhas[0]).toEqual(["00031",31.5]);
    expect(linhas.at(-1)).toEqual(["0000",0.5]);
    expect(linhas.reduce((s,r)=>s+Number(r[1]),0)).toBe(rows.reduce((s,r)=>s+r.valor,0));
    const xml = strFromU8(unzipSync(gerarXlsx(["Código","Valor"],linhas))["xl/worksheets/sheet1.xml"]);
    expect(xml).toContain('autoFilter ref="A1:B33"');
    expect(xml).toContain('<c r="B2"><v>31.5</v></c>');
    expect(xml).toContain('00031');
    expect(xml).not.toContain('Produto');
  });
  it("preserva formatação de PDF e tratamento de ausentes", () => {
    expect(linhasExportacaoRelatorio(rows.slice(0,1), columns)).toEqual([["0000",formatarMoeda(0.5)]]);
    expect(linhasExportacaoRelatorio(rows.slice(0,1), [{value:()=>null}])).toEqual([["—"]]);
  });
});

it("não exporta NaN ou infinito como valores financeiros", () => {
  const rows = [0, -2, NaN, Infinity, -Infinity];
  const columns = [{value:(row:number)=>row,kind:"currency"}];
  expect(linhasExportacaoRelatorio(rows,columns,true)).toEqual([[0],[-2],["—"],["—"],["—"]]);
  expect(linhasExportacaoRelatorio(rows,columns)).toEqual([[formatarMoeda(0)],[formatarMoeda(-2)],["—"],["—"],["—"]]);
});

it("valida valores derivados pelo formatador de exportação", () => {
  for (const excel of [true, false]) {
    expect(linhasExportacaoRelatorio([1], [{value:()=>null,exportValue:()=>Infinity}], excel)).toEqual([["—"]]);
    expect(linhasExportacaoRelatorio([1], [{value:()=>null,exportValue:()=>NaN}], excel)).toEqual([["—"]]);
    expect(linhasExportacaoRelatorio([1], [{value:()=>null,exportValue:()=>"0001"}], excel)).toEqual([["0001"]]);
  }
});

it("reconcilia coleção filtrada integral, página, colunas e os três arquivos reais", async () => {
  const origem = Array.from({ length: 150 }, (_, i) => ({ id: i, nome: "RegistroQA" + String(i).padStart(3,"0"), valor: i + 0.5, privado: "CAMPO_OCULTO_" + i }));
  const filtrado = origem.filter(r => r.id < 123);
  const catalogo = [
    { id: "nome", value: (r: typeof origem[number]) => r.nome },
    { id: "valor", value: (r: typeof origem[number]) => r.valor, kind: "currency" },
    { id: "privado", value: (r: typeof origem[number]) => r.privado },
  ];
  const t = renderReportTableModel({
    features: reportFeatures, data: filtrado, columns: reportColumnDefs(catalogo,true),
    initialState: { sorting:[{id:"valor",desc:true}], pagination:{pageIndex:1,pageSize:25}, columnVisibility:{privado:false} },
    autoResetPageIndex:false,
  }, table=>table);
  const integral=t.getSortedRowModel().rows.map(r=>r.original);
  const visiveis=t.getVisibleLeafColumns().map(c=>catalogo.find(x=>x.id===c.id)!);
  const cabecalho=["Registro","Valor"];
  expect(t.getRowModel().rows.map(r=>r.original)).toEqual(integral.slice(25,50));
  expect(integral).toHaveLength(123);
  expect(integral.reduce((s,r)=>s+r.valor,0)).toBe(filtrado.reduce((s,r)=>s+r.valor,0));
  const texto=linhasExportacaoRelatorio(integral,visiveis);
  const numerico=linhasExportacaoRelatorio(integral,visiveis,true);
  const csv=await prepararArquivoCsv("qa",cabecalho,texto).text();
  const xml=strFromU8(unzipSync(gerarXlsx(cabecalho,numerico))["xl/worksheets/sheet1.xml"]);
  const pdf=await exportarPdfAnalitico({ titulo:"QA",contexto:{empresaNome:"Fixture QA",periodo:{inicial:"2026-12-01",final:"2026-12-17"}}, colunas:cabecalho,linhas:texto,modo:"arquivo" });
  if(!pdf) throw Error("PDF ausente");
  const conteudo=await pdf.text();
  expect(csv.trim().split(/\r?\n/)).toHaveLength(124);
  expect(xml).toContain('autoFilter ref="A1:B124"');
  for (const arquivo of [csv,xml,conteudo]) {
    for(const r of integral) expect(arquivo).toContain(r.nome);
    expect(arquivo).not.toContain("RegistroQA123");
    expect(arquivo).not.toContain("CAMPO_OCULTO");
    expect(arquivo.indexOf("RegistroQA122")).toBeLessThan(arquivo.indexOf("RegistroQA000"));
  }
  expect(xml).toContain('<c r="B2"><v>122.5</v></c>');
});
