import type { ResumoVendas } from "@/lib/vendas";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
export type Linha360 = [dominio:string, indicador:string, valor:string, contexto:string];
export type Alerta360 = {
  id:string;
  titulo:string;
  detalhe:string;
  href:string;
  nivel:"atencao"|"informativo";
  dominio:string;
  natureza?:"risco"|"oportunidade"|"mudanca"|"informativo";
  prioridade?:"alta"|"media"|"baixa";
  score?:number;
};
export type Dominio360Snapshot = {id:string;titulo:string;estado:"loading"|"error"|"ok"|"not-applicable";linhas:Linha360[];alertas:Alerta360[]};
export function linhasComerciais360(resumo:ResumoVendas|null):Linha360[] {
 if(!resumo)return [["Comercial","Disponibilidade","Indisponível","Consulta de vendas sem resultado válido"]];
 return [
 ["Comercial","Faturamento",formatarMoeda(resumo.faturamento),"Período aplicado"],
 ["Comercial","Documentos faturados",formatarNumero(resumo.notas,0),"Chaves distintas de nota"],
 ["Comercial","Ticket médio",resumo.notas>0?formatarMoeda(resumo.ticketMedio):"Indisponível","Receita por documento"],
 ["Comercial","Clientes identificados",formatarNumero(resumo.clientesIdentificados,0),"Período aplicado"],
 ["Comercial","Lucro bruto coberto",resumo.faturamentoComCusto>0?formatarMoeda(resumo.lucroBruto):"Indisponível","Somente base com custo"],
 ["Comercial","Margem bruta coberta",resumo.faturamentoComCusto>0?formatarPercentual(resumo.margemBruta,1):"Indisponível","Somente base com custo"],
 ["Comercial","Cobertura de custo",resumo.faturamentoComCusto>0?formatarPercentual(resumo.coberturaCusto,1):"Indisponível","Não representa cobertura integral da fonte"]
 ];
}
export function linhasDominios360(dominos:readonly Dominio360Snapshot[]):Linha360[]{
 return dominos.flatMap<Linha360>(d=>d.estado==="ok"?d.linhas:[[d.titulo,"Disponibilidade",d.estado==="not-applicable"?"Não aplicável":d.estado==="loading"?"Consultando":"Indisponível","Sem valor confirmado"]]);
}
