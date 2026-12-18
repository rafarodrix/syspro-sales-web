import {describe,it,expect} from "vitest";
import type {VendaComEmpresa} from "./syspro-api";
import {identidadeItem} from "./report-commercial-identity";
import {agruparVendasPorNota,valorItem} from "./vendas";
import {filtrarItensDetalhe,lerDetalheItem,linkDetalheItensVendas,rotuloDetalheItem} from "./drilldown-vendas";
const venda=(i:number,overrides:Partial<VendaComEmpresa>={}):VendaComEmpresa=>({
 empresa_codigo:"1",empresa_id:"empresa-a",empresa_nome:"Empresa A",nf_numero:String(i),cliente_nome:"Cliente "+i,cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:String(i),produto_codigo_auxiliar:String(i),produto_descricao:"Produto "+i,produto_departamento:"Departamento "+i,produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:60,vendedor_nome:"Vendedor",nf_dt_emissao:"01/12/2026",nf_modelo:"55",nf_forma_pagto:"PIX",...overrides
});
describe("drill-down comercial por itens",()=>{
 it("reconcilia um departamento sem carregar os demais itens da nota",()=>{
  const a=venda(1),b=venda(2,{nf_numero:a.nf_numero});
  const recorte=filtrarItensDetalhe([a,b],{dimensao:"departamento",valor:"Departamento 1"});
  expect(recorte).toEqual([a]);
  expect(agruparVendasPorNota(recorte)[0].total).toBe(valorItem(a));
  expect(agruparVendasPorNota([a,b])[0].total).toBe(valorItem(a)+valorItem(b));
 });
 it("preserva empresa, unidade e período sem expor chave interna no rótulo",()=>{
  const a=venda(1),b=venda(1,{empresa_id:"empresa-b"}),c=venda(1,{produto_un:"CX"});
  const periodo={inicial:"2026-12-01",final:"2026-12-17"};
  const link=linkDetalheItensVendas("empresa-a",periodo,"produto",identidadeItem(a));
  const params=new URL(link!,"https://example.test").searchParams;
  expect(params.get("empresa")).toBe("empresa-a");expect(params.get("periodoFinal")).toBe(periodo.final);
  const detalhe=lerDetalheItem(params)!;
  expect(filtrarItensDetalhe([a,b,c],detalhe)).toEqual([a]);
  expect(rotuloDetalheItem(detalhe,[a])).toContain("Produto 1");
  expect(rotuloDetalheItem(detalhe,[a])).not.toContain(identidadeItem(a));
 });
 it("fecha recortes inválidos sem ampliar a consulta",()=>{
  const dados=[venda(1)];
  for(const query of ["detalheItem=outro&valorItem=1","detalheItem=produto","valorItem=1"]){
   expect(filtrarItensDetalhe(dados,lerDetalheItem(new URLSearchParams(query)))).toEqual([]);
  }
  expect(filtrarItensDetalhe(dados,lerDetalheItem(new URLSearchParams()))).toEqual(dados);
 });
});
