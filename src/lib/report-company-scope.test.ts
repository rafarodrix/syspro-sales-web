import { describe, expect, it } from "vitest";
import { escopoEmpresas, colunasPorEscopo, projetarExportacaoEmpresa, nomeArquivoRelatorio, rotuloEscopoEmpresas } from "./report-company-scope";

describe("escopo empresarial dos relatórios", () => {
  const empresas = [{id:"matriz"},{id:"filial"}];
  it("restringe o escopo às unidades autorizadas", () => {
    expect(escopoEmpresas("filial,externa,filial", empresas)).toEqual([{id:"filial"}]);
    expect(escopoEmpresas("todas", empresas)).toEqual(empresas);
  });
  it("remove empresa somente no escopo individual conhecido", () => {
    const cols = [{id:"empresa"},{id:"item"}];
    expect(colunasPorEscopo(cols,1)).toEqual([{id:"item"}]);
    expect(colunasPorEscopo(cols,2)).toEqual(cols);
    expect(colunasPorEscopo(cols)).toEqual(cols);
    expect(cols).toHaveLength(2);
  });
  it("mantém números e alinhamento nas exportações", () => {
    const cols = ["Empresa","Item","Total","Empresa / escopo"];
    const rows = [["Matriz","001",12.5,"Matriz"]];
    expect(projetarExportacaoEmpresa(cols,rows,1)).toEqual({colunas:["Item","Total"],linhas:[["001",12.5]]});
    expect(projetarExportacaoEmpresa(cols,rows,2)).toEqual({colunas:cols,linhas:rows});
    expect(rows[0]).toHaveLength(4);
    expect(()=>projetarExportacaoEmpresa(cols,[[1]],1)).toThrow();
  });
  it("preserva a unidade no nome do arquivo individual", () => {
    expect(nomeArquivoRelatorio("Itens","Matriz","123","2026-12-01","2026-12-16")).toContain("Matriz-123");
  });
});

it("identifica apenas grupos comuns a todas as unidades selecionadas", () => {
  const a={razaoSocial:"Matriz",grupoId:"g",grupoNome:"Grupo A"};
  const b={razaoSocial:"Filial",grupoId:"g",grupoNome:"Grupo A"};
  expect(rotuloEscopoEmpresas([a])).toBe("Matriz");
  expect(rotuloEscopoEmpresas([a,b])).toBe("Grupo A · Consolidado (2 empresas)");
  expect(rotuloEscopoEmpresas([a,{...b,grupoId:"outro"}])).toBe("Consolidado (2 empresas)");
});
