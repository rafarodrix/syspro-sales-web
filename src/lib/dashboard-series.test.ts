import { describe,it,expect } from "vitest";
import { serieEvolucaoDashboard } from "./dashboard-series";
describe("evolução diária do dashboard",()=>{
 const periodo={inicial:"2026-12-01",final:"2026-12-03"},anterior={inicial:"2026-11-01",final:"2026-11-02"};
 const dados=[{data:"2026-12-01",faturamento:0,notas:1,itens:1,ticket:0},{data:"2026-12-03",faturamento:20,notas:2,itens:2,ticket:10}];
 it("distingue ticket zero observado de ausência de documentos e de data comparável",()=>{
  const pontos=serieEvolucaoDashboard(dados,[],"ticket",periodo,anterior);
  expect(pontos.map(p=>p.total)).toEqual([0,null,10]);
  expect(pontos.map(p=>p.totalAnterior)).toEqual([null,null,undefined]);
  expect(pontos.map(p=>p.dataAnterior)).toEqual(["2026-11-01","2026-11-02",undefined]);
 });
 it("trata dia sem movimento como zero somente para medidas aditivas",()=>{
  expect(serieEvolucaoDashboard(dados,[],"faturamento",periodo).map(p=>p.total)).toEqual([0,0,20]);
  expect(serieEvolucaoDashboard(dados,[],"notas",periodo).map(p=>p.total)).toEqual([1,0,2]);
 });
});
