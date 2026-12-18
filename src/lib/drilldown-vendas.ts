import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { PeriodoAnalitico } from "@/lib/analytics-contract";
import { identidadeItem } from "@/lib/report-commercial-identity";

export type DimensaoDetalheItem="produto"|"departamento"|"vendedor"|"formaPagamento";
export type DetalheItem={dimensao:DimensaoDetalheItem;valor:string};
export type DetalheItemAplicado=DetalheItem|{dimensao:"invalido";valor:""};
export function dimensaoDetalheItem(v:string):v is DimensaoDetalheItem{
 return v==="produto"||v==="departamento"||v==="vendedor"||v==="formaPagamento";
}
export function linkDetalheItensVendas(empresaId:string|undefined,periodo:PeriodoAnalitico|undefined,dimensao:string,valor:string|undefined){
 if(!empresaId||!periodo||!dimensaoDetalheItem(dimensao)||!valor)return undefined;
 return "/vendas?"+new URLSearchParams({empresa:empresaId,periodoInicial:periodo.inicial,periodoFinal:periodo.final,detalheItem:dimensao,valorItem:valor});
}
export function lerDetalheItem(params:{get:(chave:string)=>string|null}):DetalheItemAplicado|null{
 const dimensao=params.get("detalheItem"),valor=params.get("valorItem");
 if(dimensao===null&&valor===null)return null;
 if(!dimensao||!dimensaoDetalheItem(dimensao)||!valor||valor.length>1024)return {dimensao:"invalido",valor:""};
 return {dimensao,valor};
}
export function filtrarItensDetalhe<T extends VendaComEmpresa>(vendas:T[],detalhe:DetalheItemAplicado|null):T[]{
 if(!detalhe)return vendas;
 if(detalhe.dimensao==="invalido")return [];
 return vendas.filter(v=>{
  const valor=detalhe.dimensao==="produto"?identidadeItem(v):
   detalhe.dimensao==="departamento"?v.produto_departamento?.trim()||"Sem departamento":
   detalhe.dimensao==="vendedor"?v.vendedor_nome?.trim()||"Sem vendedor":
   v.nf_forma_pagto?.trim()||"Não informado";
  return valor===detalhe.valor;
 });
}
/** Identidade interna nunca é apresentada ao usuário ou no documento gerado. */
export function rotuloDetalheItem(detalhe:DetalheItemAplicado,linhas:readonly VendaComEmpresa[]):string{
 if(detalhe.dimensao==="invalido")return "Recorte inválido";
 if(detalhe.dimensao==="produto"){const i=linhas[0];return i?["Produto",i.produto_codigo_auxiliar,i.produto_descricao,i.produto_un].filter(Boolean).join(" · "):"Produto selecionado (sem itens no período)";}
 return ({departamento:"Departamento",vendedor:"Vendedor",formaPagamento:"Forma de pagamento"} as const)[detalhe.dimensao]+": "+detalhe.valor;
}
