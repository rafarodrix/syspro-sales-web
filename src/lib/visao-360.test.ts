import { describe, it, expect } from "vitest";
import type { ItemRelatorioCompras, RelatorioCompras } from "./relatorio-compras";
import { filtrarTitulosEmpresa, link360, resumoCompras360 } from "./visao-360";
describe("Visão 360",()=>{
 it("não retorna títulos de outras empresas nem registros sem código",()=>{
  const a={empresa_codigo:"01"},b={empresa_codigo:"02"},c={};
  expect(filtrarTitulosEmpresa([a,b,c,null],"1")).toEqual([a]);
  expect(filtrarTitulosEmpresa([b,c],"1")).toEqual([]);
  expect(filtrarTitulosEmpresa([a],"")).toEqual([]);
 });
 it("valoriza capital exclusivamente pela reposição conhecida",()=>{
  const item = {estoqueAtual:10, demandaLiquida:20, mediaDiaria:1, semBaseEstoque:false, custoEstoqueAquisicao:100, custoEstoqueReposicao:150} as ItemRelatorioCompras;
  const rel = (itens: ItemRelatorioCompras[]) => ({itens} as RelatorioCompras);
  expect(resumoCompras360(rel([item,{...item,custoEstoqueReposicao:null}]),30)).toMatchObject({capital:150,valorizados:1});
  expect(resumoCompras360(rel([{...item,custoEstoqueReposicao:null}]),30)).toMatchObject({capital:null,valorizados:0});
 });
 it("preserva período e empresa no detalhamento",()=>{
  expect(link360("/relatorios/compras","A",{inicial:"2026-12-01",final:"2026-12-04"})).toBe("/relatorios/compras?empresa=A&periodoInicial=2026-12-01&periodoFinal=2026-12-04");
 });
});
