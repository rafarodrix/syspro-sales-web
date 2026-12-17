import { zipSync, strToU8 } from "fflate";

type Celula = string | number | null | undefined;
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const doc = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
function coluna(i: number) {
  let s = "";
  for (let n = i+1; n; n = Math.floor((n-1)/26)) s = String.fromCharCode(65+(n-1)%26)+s;
  return s;
}

export function gerarXlsx(colunas: string[], linhas: Celula[][]): Uint8Array {
  if (!colunas.length || colunas.length > 16384 || linhas.length >= 1048576 || linhas.some(l => l.length !== colunas.length)) throw new Error("Dimensões inválidas para Excel.");
  const rows = [colunas, ...linhas].map((linha,i) => '<row r="'+(i+1)+'">'+linha.map((v,j) => {
    const ref = coluna(j)+(i+1);
    if (typeof v === "number") {
      if (!Number.isFinite(v)) throw new Error("Número inválido.");
      return '<c r="'+ref+'"><v>'+v+'</v></c>';
    }
    const valor = String(v ?? "");
    if (valor.length > 32767) throw new Error("Texto excede o limite do Excel.");
    return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(valor)+'</t></is></c>';
  }).join("")+'</row>').join("");
  return zipSync({
    "[Content_Types].xml": doc('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    "_rels/.rels": doc('<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    "xl/workbook.xml": doc('<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Relatório" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": doc('<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    "xl/worksheets/sheet1.xml": doc('<worksheet xmlns="'+ns+'"><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+coluna(colunas.length-1)+(linhas.length+1)+'"/></worksheet>'),
  });
}

export function prepararArquivoXlsx(nome: string, colunas: string[], linhas: Celula[][]): File {
  return new File([Uint8Array.from(gerarXlsx(colunas, linhas))], nome+".xlsx", {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

export function exportarParaXlsx(nome: string, colunas: string[], linhas: Celula[][]) {
  const blob = prepararArquivoXlsx(nome, colunas, linhas);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome+".xlsx";
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); window.setTimeout(()=>URL.revokeObjectURL(url), 60000); }
}
