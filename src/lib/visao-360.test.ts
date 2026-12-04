import { describe, it, expect } from "vitest";
import { filtrarTitulosEmpresa, link360 } from "./visao-360";
describe("Visão 360",()=>{
 it("não retorna títulos de outras empresas nem registros sem código",()=>{
  const a={empresa_codigo:"01"},b={empresa_codigo:"02"},c={};
  expect(filtrarTitulosEmpresa([a,b,c,null],"1")).toEqual([a]);
  expect(filtrarTitulosEmpresa([b,c],"1")).toEqual([]);
  expect(filtrarTitulosEmpresa([a],"")).toEqual([]);
 });
 it("preserva período e empresa no detalhamento",()=>{
  expect(link360("/relatorios/compras","A",{inicial:"2026-12-01",final:"2026-12-04"})).toBe("/relatorios/compras?empresa=A&periodoInicial=2026-12-01&periodoFinal=2026-12-04");
 });
});
