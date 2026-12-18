import {describe,it,expect} from "vitest";
import type {VendaComEmpresa} from "./syspro-api";
import {resumoVendas,consolidarProdutosVenda} from "./vendas";
import {linhasDetalhes360,celulasDetalhes360,COLUNAS_DETALHES_360,type LinhaDetalhe360} from "./visao-360-detalhes";
import {analises360} from "./visao-360-analytics";
import {indicadoresEficiencia360} from "./visao-360-export";
const venda=(i:number,overrides:Partial<VendaComEmpresa>={}):VendaComEmpresa=>({
 empresa_codigo:"1",empresa_id:"empresa-a",empresa_nome:"Empresa A",nf_numero:String(i),cliente_nome:"Cliente "+i,cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:String(i),produto_codigo_auxiliar:String(i),produto_descricao:"Produto "+i,produto_departamento:"Departamento "+i,produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:60,vendedor_nome:"Vendedor",nf_dt_emissao:"01/12/2026",nf_modelo:"55",nf_forma_pagto:"PIX",...overrides
});
describe("exportação analítica Visão 360",()=>{
 it("preserva todos os produtos elegíveis, contexto e receita diária",()=>{
  const vendas=Array.from({length:12},(_,i)=>venda(i+1));
  const periodo={inicial:"2026-12-01",final:"2026-12-03"},resumo=resumoVendas(vendas);
  const linhas=linhasDetalhes360({empresa:"Empresa A",periodo,vendas,anteriores:null,produtos:consolidarProdutosVenda(vendas),resumo,resumoAnterior:null});
  expect(linhas.every(l=>l.length===COLUNAS_DETALHES_360.length)).toBe(true);
  expect(linhas[0][5]).toBe("2026-12-01 a 2026-12-03");
  const receita=linhas.filter(l=>l[0]==="Evolução diária — atual"&&l[4]==="Faturamento");
  expect(receita.reduce((s,l)=>s+Number(l[5]??0),0)).toBeCloseTo(resumo.faturamento,2);
  expect(linhas.filter(l=>l[0]==="Pareto de produtos — detalhes"&&l[4]==="Receita")).toHaveLength(12);
  expect(linhas.some(l=>l[0]==="Evolução diária — comparação"&&l[7]==="Indisponível")).toBe(true);
 });
 it("reconcilia lucro e margem cobertos em dias parciais, completos e sem base",()=>{
  const vendas=[venda(1),venda(2,{produto_vlr_custo_reposicao:0}),venda(3,{nf_dt_emissao:"02/12/2026"}),venda(4,{nf_dt_emissao:"03/12/2026",produto_vlr_custo_reposicao:0})];
  const periodo={inicial:"2026-12-01",final:"2026-12-04"},resumo=resumoVendas(vendas);
  const d=analises360(vendas,null,periodo).evolucao;
  expect(d[0]).toMatchObject({receita:200,receitaCoberta:100,lucro:40,margem:40,cobertura:50,estadoCobertura:"partial"});
  expect(d[1]).toMatchObject({lucro:40,margem:40,cobertura:100,estadoCobertura:"complete"});
  expect(d[2]).toMatchObject({lucro:null,margem:null,cobertura:0});
  expect(d[3]).toMatchObject({lucro:null,margem:null,cobertura:null});
  expect(d.reduce((s,p)=>s+(p.lucro??0),0)).toBe(resumo.lucroBruto);
  const linhas=linhasDetalhes360({empresa:"Empresa A",periodo,vendas,anteriores:null,produtos:consolidarProdutosVenda(vendas),resumo,resumoAnterior:null});
  expect(linhas.filter(l=>l[0]==="Rentabilidade diária"&&l[4]==="Lucro bruto coberto").map(l=>l[5])).toEqual([40,40,null,null]);
  expect(linhas.filter(l=>l[0]==="Rentabilidade diária"&&l[4]==="Base de custo").map(l=>l[5])).toEqual(["Parcial","Completa","Indisponível","Indisponível"]);
  expect(linhas.filter(l=>l[0]==="Destaques"&&["Vendedor com maior faturamento","Departamento líder","Forma de pagamento predominante"].includes(l[4]))).toHaveLength(3);
 });
 it("não apresenta participação artificial quando as formas de pagamento somam zero",()=>{
  const periodo={inicial:"2026-12-01",final:"2026-12-03"};
  const resumo={...resumoVendas([]),porFormaPagamento:[{nome:"PIX",total:100,percentual:0},{nome:"Devolução",total:-100,percentual:0}]};
  const linhas=linhasDetalhes360({empresa:"Empresa A",periodo,vendas:[],anteriores:null,produtos:[],resumo,resumoAnterior:null});
  const participacoes=linhas.filter(l=>l[0]==="Formas de pagamento"&&l[4]==="Participação");
  expect(participacoes.map(l=>[l[5],l[7]])).toEqual([[null,"Indisponível"],[null,"Indisponível"]]);
  expect(linhas.filter(l=>l[0]==="Formas de pagamento"&&l[4]==="Faturamento").map(l=>l[5])).toEqual([100,-100]);
 });
 it("distingue zero, indisponibilidade e números nas exportações",()=>{
  const linhas:LinhaDetalhe360[]=[
   ["Painel","Categoria","Empresa","","Indicador",12.5,"BRL","Disponível"],
   ["Painel","Categoria","Empresa","","Indicador",0,"BRL","Disponível"],
   ["Painel","Categoria","Empresa","","Indicador",null,"BRL","Indisponível"]
  ];
  expect(celulasDetalhes360(linhas,"xlsx").map(l=>l[5])).toEqual([12.5,0,""]);
  expect(celulasDetalhes360(linhas,"csv").map(l=>l[5])).toEqual(["12,5","0",""]);
  expect(celulasDetalhes360(linhas,"pdf")[2][5]).toBe("—");
  expect(celulasDetalhes360(linhas,"pdf")[2][7]).toBe("Indisponível");
  expect(indicadoresEficiencia360(resumoVendas([])).every(i=>i.valor==="Indisponível")).toBe(true);
 });
});
