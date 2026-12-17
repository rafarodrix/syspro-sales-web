import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { gerarXlsx } from "./exportar-xlsx";
import { linhasExportacaoRelatorio } from "./report-table-export";
import { formatarMoeda } from "./formatters";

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
