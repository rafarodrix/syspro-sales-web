import { dataCompraIso, chaveClienteFrequencia, normalizarNomeCliente } from "@/lib/clientes-frequencia";
import { erroPeriodo, type Periodo } from "@/lib/periodo";
import { isClienteConsumidorGenerico, valorItem, chaveDaNota, resumirMargens } from "@/lib/vendas";
import type { VendaComEmpresa } from "@/lib/syspro-api";

export type SegmentoRfm = "alto-valor" | "fieis" | "promissores" | "em-risco" | "reativar" | "regular";
type Base = { chave:string; nome:string; empresa:string; empresaNome:string; ultima:string; notas:Set<string>; valor:number; vendas:VendaComEmpresa[] };
/** Percentil por posição média dos empates; pontuação relativa ao universo. */
function pontuar(valores:number[], menorMelhor=false) {
 const ordenados=[...valores].sort((a,b)=>menorMelhor?b-a:a-b);
 const scores=new Map<number,number>();
 for(let i=0;i<ordenados.length;){
  let j=i+1;while(j<ordenados.length&&ordenados[j]===ordenados[i])j++;
  scores.set(ordenados[i],Math.min(5,1+Math.floor(5*((i+j-1)/2+0.5)/ordenados.length)));i=j;
 }
 return scores;
}
export function segmentarRfm(vendas:readonly VendaComEmpresa[],periodo:Periodo){
 if(erroPeriodo(periodo))throw new Error("Período inválido.");
 const bases=new Map<string,Base>();let excluidos=0;
 for(const v of vendas){
  const data=dataCompraIso(v.nf_dt_emissao),nome=normalizarNomeCliente(v.cliente_nome),id=chaveClienteFrequencia(nome);
  const valor=valorItem(v);
  if(!data||data<periodo.inicial||data>periodo.final||!id||isClienteConsumidorGenerico(v.cliente_nome)||!Number.isFinite(valor)||valor<=0||!v.nf_numero?.trim()){excluidos++;continue;}
  const empresa=v.empresa_id||v.empresa_codigo;
  const chave=JSON.stringify([empresa,id,v.cliente_cidade?.trim().toUpperCase()??"",v.cliente_uf?.trim().toUpperCase()??""]);
  const empresaNome=v.empresa_nome?.trim() || v.empresa_razao?.trim() || (v.empresa_codigo ? `Empresa ${v.empresa_codigo}` : "Empresa não identificada");
  const item=bases.get(chave)??{chave,nome,empresa,empresaNome,ultima:data,notas:new Set<string>(),valor:0,vendas:[]};
  if(data>item.ultima)item.ultima=data;
  item.notas.add(chaveDaNota(v));item.valor+=valor;item.vendas.push(v);bases.set(chave,item);
 }
 const base=[...bases.values()].map(x=>({...x,recencia:(Date.parse(periodo.final)-Date.parse(x.ultima))/86400000,frequencia:x.notas.size}));
 const r=pontuar(base.map(x=>x.recencia),true),f=pontuar(base.map(x=>x.frequencia)),m=pontuar(base.map(x=>x.valor));
 const itens=base.map(x=>{
  const R=r.get(x.recencia)!,F=f.get(x.frequencia)!,M=m.get(x.valor)!;
  const segmento:SegmentoRfm=R>=4&&F>=4&&M>=4?"alto-valor":R<=2&&F>=4?"em-risco":R<=2&&M>=4?"reativar":F>=4?"fieis":R>=4&&F<=3?"promissores":"regular";
  const margem=resumirMargens(x.vendas);
  return {chave:x.chave,nome:x.nome,empresa:x.empresa,empresaNome:x.empresaNome,ultima:x.ultima,recencia:x.recencia,frequencia:x.frequencia,valor:x.valor,R,F,M,segmento, ticket:x.valor/x.frequencia, lucro:margem.coberturaCusto>0?margem.lucroBruto:null,coberturaCusto:margem.coberturaCusto};
 }).sort((a,b)=>b.valor-a.valor||a.chave.localeCompare(b.chave));
 return {itens,excluidos,amostraPequena:itens.length<20};
}
