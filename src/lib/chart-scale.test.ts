import { describe, expect, it } from "vitest";
import { escalaLinear, posicaoDia, diaMaisProximo, indicesDeEixo, caminhoLinear } from "./chart-scale";
describe("contratos de visualização",()=>{
  it("inclui zero e extremos",()=>{
    for(const valores of [[0,0],[-100,-5],[-12,42],[0,0.04],[50000,51000],[null,0,NaN]]){
    const escala=escalaLinear(valores);
    expect(escala.minimo).toBeLessThanOrEqual(0);
    expect(escala.maximo).toBeGreaterThanOrEqual(0);
    for(const v of valores)if(typeof v==="number"&&Number.isFinite(v)){
      expect(v).toBeGreaterThanOrEqual(escala.minimo);
      expect(v).toBeLessThanOrEqual(escala.maximo);
    }
    expect(escala.marcas.length).toBeLessThanOrEqual(8);
    expect(escala.maximo).toBeGreaterThan(escala.minimo);
    }
  });
  it("não inventa frações de documentos, nem suaviza lacunas",()=>{
    expect(escalaLinear([1,2],true).marcas.every(Number.isInteger)).toBe(true);
    expect(caminhoLinear([{x:2,y:4},{x:4,y:null},{x:6,y:2},{x:8,y:3}])).toBe("M 2,4 M 6,2 L 8,3");
  });
  it("rótulos e seleção usam a posição real, inclusive no último dia",()=>{
    for(const total of [1,2,7,17,365,1000]){
      const indices=indicesDeEixo(total,5);
      expect(indices[0]).toBe(0);
      expect(indices.at(-1)).toBe(total-1);
      expect(new Set(indices).size).toBe(indices.length);
      for(let i=0;i<total;i++)expect(diaMaisProximo(posicaoDia(i,total),total)).toBe(i);
    }
  });
});
