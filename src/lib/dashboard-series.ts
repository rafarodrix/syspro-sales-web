import type { DiaMetricasVendas,MetricaDeVendas,PontoFaturamento } from "./vendas";
import type { Periodo } from "./periodo";

export type PontoEvolucaoDashboard=Omit<PontoFaturamento,"total"|"totalAnterior">&{
 total:number|null;totalAnterior?:number|null;dataAnterior?:string;
};

/** Alinha pelo dia relativo ao início de cada recorte e preserva ausência de denominador. */
export function serieEvolucaoDashboard(atuais:readonly DiaMetricasVendas[],anteriores:readonly DiaMetricasVendas[],metrica:MetricaDeVendas,periodo:Periodo,comparacao?:Periodo):PontoEvolucaoDashboard[]{
 const mapaAtual=new Map(atuais.map(d=>[d.data,d]));
 const mapaAnterior=new Map(anteriores.map(d=>[d.data,d]));
 const valor=(d:DiaMetricasVendas|undefined)=>metrica==="ticket"&&(!d||!d.notas)?null:d?.[metrica]??0;
 const inicio=Date.parse(periodo.inicial+"T00:00:00Z"),fim=Date.parse(periodo.final+"T00:00:00Z");
 const iniAnt=comparacao?Date.parse(comparacao.inicial+"T00:00:00Z"):NaN;
 const fimAnt=comparacao?Date.parse(comparacao.final+"T00:00:00Z"):NaN;
 const pontos:PontoEvolucaoDashboard[]=[];
 for(let t=inicio;t<=fim;t+=86400000){
  const data=new Date(t).toISOString().slice(0,10);
  const anterior=iniAnt+(t-inicio);
  const dataAnterior=Number.isFinite(anterior)&&anterior<=fimAnt?new Date(anterior).toISOString().slice(0,10):undefined;
  pontos.push({data,rotulo:data,total:valor(mapaAtual.get(data)),...(dataAnterior?{dataAnterior,totalAnterior:valor(mapaAnterior.get(dataAnterior))}:{})});
 }
 return pontos;
}
