import {describe,it,expect} from "vitest";
import {pareto360,contribuicao360} from "./visao-360-analytics";
describe("análises 360",()=>{
 it("preserva denominador completo e residual do Pareto",()=>{
  const r=pareto360([{rotulo:"A",valor:60},{rotulo:"B",valor:30},{rotulo:"C",valor:10},{rotulo:"D",valor:-5}],1);
  expect(r.detalhes.map(p=>p.valor)).toEqual([60,30,10]);expect(r.detalhes.at(-1)?.acumulado).toBe(100);expect(r.total).toBe(100);expect(r.excluidos).toBe(1);expect(r.pontos.map(p=>p.valor)).toEqual([60,40]);expect(r.pontos.at(-1)?.acumulado).toBe(100);
 });
 it("reconcilia ponte de contribuição positiva e negativa",()=>{
  const p=contribuicao360(100,120,[{rotulo:"A",valor:40},{rotulo:"B",valor:-15}],1);
  expect(p.filter(i=>i.tipo==="delta").reduce((s,i)=>s+i.valor,0)).toBe(20);
  expect(p.at(-2)?.fim).toBe(120);expect(p.at(-1)?.fim).toBe(120);
 });
});
