import { describe, expect, it } from "vitest";
import {
  compararDimensao,
  ordenarComparativo,
  resumirComparativo,
  resumirMetricasComparativas,
  compararMetrica,
} from "@/lib/comparativo-dimensao";

describe("comparativo por dimensão", () => {
  const atual = [
    { nome: "Bebidas", faturamento: 600 },
    { nome: "Limpeza", faturamento: 300 },
    { nome: "Pet", faturamento: 100 },
  ];
  const anterior = [
    { nome: "Bebidas", faturamento: 400 },
    { nome: "Limpeza", faturamento: 500 },
    { nome: "Frios", faturamento: 100 },
  ];

  it("calcula variação em valor e percentual por dimensão", () => {
    const linhas = compararDimensao(atual, anterior);
    const bebidas = linhas.find((linha) => linha.nome === "Bebidas")!;
    expect(bebidas.variacaoValor).toBe(200);
    expect(bebidas.variacaoPercentual).toBeCloseTo(50);
    const limpeza = linhas.find((linha) => linha.nome === "Limpeza")!;
    expect(limpeza.variacaoValor).toBe(-200);
    expect(limpeza.variacaoPercentual).toBeCloseTo(-40);
  });

  it("marca item sem base anterior como novo e unifica a dimensão que desapareceu", () => {
    const linhas = compararDimensao(atual, anterior);
    const pet = linhas.find((linha) => linha.nome === "Pet")!;
    expect(pet.novo).toBe(true);
    expect(pet.variacaoPercentual).toBeNull();
    const frios = linhas.find((linha) => linha.nome === "Frios")!;
    expect(frios.novo).toBe(false);
    expect(frios.atual).toBe(0);
    expect(frios.variacaoValor).toBe(-100);
  });

  it("compara participação no total (mix)", () => {
    const linhas = compararDimensao(atual, anterior);
    const bebidas = linhas.find((linha) => linha.nome === "Bebidas")!;
    // total atual 1000 → 60%; total anterior 1000 → 40%
    expect(bebidas.participacaoAtual).toBeCloseTo(60);
    expect(bebidas.participacaoAnterior).toBeCloseTo(40);
    expect(bebidas.variacaoParticipacao).toBeCloseTo(20);
  });

  it("ordena por impacto, por queda e por ganho de participação", () => {
    const linhas = compararDimensao(atual, anterior);
    const porImpacto = ordenarComparativo(linhas, "impacto");
    expect(porImpacto[0].variacaoValor).toBe(200);
    const porQueda = ordenarComparativo(linhas, "queda");
    expect(porQueda.every((linha) => linha.variacaoValor < 0)).toBe(true);
    // maior queda percentual: Frios saiu de 100 para 0 (-100%)
    expect(porQueda[0].nome).toBe("Frios");
    expect(porQueda[1].nome).toBe("Limpeza");
    const porParticipacao = ordenarComparativo(linhas, "participacao");
    expect(porParticipacao[0].nome).toBe("Bebidas");
  });

  it("resume altas, quedas, novos e os maiores movimentos", () => {
    const resumo = resumirComparativo(compararDimensao(atual, anterior));
    expect(resumo.totalAtual).toBe(1000);
    expect(resumo.totalAnterior).toBe(1000);
    expect(resumo.cresceram).toBe(2); // Bebidas e Pet (novo)
    expect(resumo.cairam).toBe(2);
    expect(resumo.novos).toBe(1);
    expect(resumo.maiorAlta?.nome).toBe("Bebidas");
    expect(resumo.maiorQueda?.nome).toBe("Limpeza");
  });

  it("não gera divisão por zero quando a dimensão não tem faturamento", () => {
    const linhas = compararDimensao([{ nome: "Vazio", faturamento: 0 }], []);
    expect(linhas[0].participacaoAtual).toBe(0);
    expect(linhas[0].variacaoPercentual).toBeNull();
  });
  it("preserva produtos homônimos por identidade comercial e distingue ausência de faturamento zero", () => {
    const linhas = compararDimensao(
      [{ chave: "empresa1:produto1", nome: "Produto", faturamento: 0 }, { chave: "empresa2:produto1", nome: "Produto", faturamento: 50 }],
      [{ chave: "empresa1:produto1", nome: "Produto", faturamento: 0 }, { chave: "empresa3:produto1", nome: "Produto", faturamento: 30 }],
    );
    expect(linhas).toHaveLength(3);
    expect(linhas.find(l => l.chave === "empresa1:produto1")?.novo).toBe(false);
    expect(linhas.find(l => l.chave === "empresa2:produto1")?.novo).toBe(true);
    expect(linhas.find(l => l.chave === "empresa3:produto1")?.semMovimentoAtual).toBe(true);
  });
});

describe("integridade dos indicadores comparativos",()=>{
  it("pondera margem sobre receita coberta e não sobre média dos percentuais",()=>{
    const resultado=resumirMetricasComparativas([
      {nome:"A",faturamento:10000,faturamentoComCusto:10000,metricas:{lucro:2000,margem:20},documentos:["empresa:55:1","empresa:55:2"]},
      {nome:"B",faturamento:1000,faturamentoComCusto:1000,metricas:{lucro:500,margem:50},documentos:["empresa:55:2"]},
      {nome:"C",faturamento:1000,faturamentoComCusto:0,metricas:{lucro:null},documentos:["empresa:55:3"]},
    ]);
    expect(resultado.margem).toBeCloseTo(2500/11000*100);
    expect(resultado.cobertura).toBeCloseTo(11000/12000*100);
    expect(resultado.pedidos).toBe(3);
    expect(resultado.ticket).toBe(4000);
  });
  it("não inventa bases de custo ou identidades documentais",()=>{
    const resultado=resumirMetricasComparativas([{nome:"A",faturamento:100,metricas:{margem:20,pedidos:2}}]);
    expect(resultado.margem).toBeNull();
    expect(resultado.cobertura).toBeNull();
    expect(resultado.pedidos).toBeNull();
    expect(resultado.ticket).toBeNull();
  });
  it("preserva ausência de custo e distingue zero de ausência",()=>{
    expect(compararMetrica(null,20).delta).toBeNull();
    expect(compararMetrica(0,20).delta).toBe(-20);
    expect(compararMetrica(10,0).percentual).toBeNull();
  });
  it("mantém as bases originais após filtrar somente quedas",()=>{
    const linhas=compararDimensao([{nome:"A",faturamento:10,faturamentoComCusto:10,metricas:{lucro:2}},{nome:"B",faturamento:30}], [{nome:"A",faturamento:20},{nome:"B",faturamento:10}]);
    const queda=ordenarComparativo(linhas,"queda");
    expect(resumirMetricasComparativas(queda.flatMap(i=>i.baseAtual??[])).margem).toBe(20);
    expect(resumirComparativo(queda).totalAtual).toBe(10);
  });
});

import { filtrarParesComparativos, correspondePesquisaComparativa } from "./comparativo-dimensao";
describe("filtros comparativos por identidade",()=>{
 it("preserva faturamento anterior quando o nome ou classe muda",()=>{
   const atual=[{id:"1",nome:"João Novo",classe:"A"},{id:"2",nome:"Maria",classe:"C"}];
   const anterior=[{id:"1",nome:"João Antigo",classe:"B"},{id:"2",nome:"Maria",classe:"C"}];
   const pares=filtrarParesComparativos(atual,anterior,i=>i.id,i=>i.classe==="A");
   expect(pares.atual).toEqual([atual[0]]);
   expect(pares.anterior).toEqual([anterior[0]]);
 });
 it("normaliza acentos e múltiplos termos sem depender da ordem",()=>{
   expect(correspondePesquisaComparativa("mg sao","São João","MG")).toBe(true);
   expect(correspondePesquisaComparativa("mg sao","São João","SP")).toBe(false);
 });
});
