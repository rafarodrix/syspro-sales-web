import { describe, expect, it } from "vitest";
import { oportunidadesEstoque } from "./oportunidades-gerenciais";
import type { ItemRelatorioCompras } from "./relatorio-compras";
function item(extra: Partial<ItemRelatorioCompras> = {}): ItemRelatorioCompras {
  return { estoqueAtual: 10, demandaLiquida: 20, mediaDiaria: 1, semBaseEstoque: false, custoEstoqueAquisicao: 100, custoEstoqueReposicao: 150, ...extra } as ItemRelatorioCompras;
}
describe("oportunidades de estoque", () => {
  it("preserva classificação de compras e distingue capital de perdas", () => {
    const sinais = oportunidadesEstoque([item({estoqueAtual:0}),item({estoqueAtual:2}),item({estoqueAtual:80,custoEstoqueAquisicao:800,custoEstoqueReposicao:1200}),item({estoqueAtual:90,custoEstoqueAquisicao:900,custoEstoqueReposicao:null}),item({demandaLiquida:0,custoEstoqueAquisicao:100})],30);
    expect(sinais.find(a=>a.id==="estoque-ruptura")).toMatchObject({prioridade:"alta"});
    expect(sinais.find(a=>a.id==="estoque-critica")).toMatchObject({prioridade:"alta"});
    expect(sinais.find(a=>a.id==="estoque-excesso")).toMatchObject({impacto:1200,tipoImpacto:"capital"});
    expect(sinais.find(a=>a.id==="estoque-parada")).toMatchObject({impacto:150,tipoImpacto:"capital"});
  });
  it("não transforma ausência de saldo ou base em ruptura", () => {
    const sinais = oportunidadesEstoque([item({estoqueAtual:null}),item({estoqueAtual:0,semBaseEstoque:true}),item({mediaDiaria:0})],30);
    expect(sinais.map(a=>a.id)).toEqual(["estoque-sem-base"]);
  });
  it("não inventa capital sem custo ou alerta sem demanda com saldo zero", () => {
    const sinais = oportunidadesEstoque([item({estoqueAtual:80,custoEstoqueAquisicao:800,custoEstoqueReposicao:null}),item({estoqueAtual:0,demandaLiquida:0})],30);
    expect(sinais).toHaveLength(1);
    expect(sinais[0].impacto).toBeUndefined();
    expect(oportunidadesEstoque([item()],0)).toEqual([]);
  });
});
