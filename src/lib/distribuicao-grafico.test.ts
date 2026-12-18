import { describe, expect, it } from "vitest";
import { distribuicaoGrafico } from "./distribuicao-grafico";
describe("distribuição de categorias",()=>{
 it("não confunde categoria real com agrupamento e não desenha fatias de zero",()=>{
  const r=distribuicaoGrafico([{nome:"Outros",total:50},{nome:"Pix",total:30},{nome:"Demais categorias (agrupadas)",total:10},{nome:"Cartão",total:10},{nome:"Zero",total:0}],2);
  expect(r.valida).toBe(true);
  expect(r.fatias.map(p=>[p.nome,p.total,p.agrupada])).toEqual([["Outros",50,false],["Pix",30,false],["Demais categorias (agrupadas)",20,true]]);
  expect(r.fatias.reduce((s,p)=>s+p.percentual,0)).toBe(100);
  expect(r.percentual(0)).toBe(0);
 });
 it("diferencia devolução, saldo zero e falta de base",()=>{
  const liquido=distribuicaoGrafico([{nome:"Venda",total:100},{nome:"Devolução",total:-20}]);
  expect(liquido.fatias).toEqual([]);expect(liquido.percentual(-20)).toBe(-25);
  const zero=distribuicaoGrafico([{nome:"Venda",total:100},{nome:"Devolução",total:-100}]);
  expect(zero.total).toBe(0);expect(zero.percentual(100)).toBeNull();
  expect(distribuicaoGrafico([{nome:"Inválido",total:NaN}]).total).toBeNull();
 });
});
