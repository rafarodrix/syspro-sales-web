import { razaoObservada, observacao } from "@/lib/analytics-contract";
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
 ["Comercial","Ticket médio",razaoObservada(resumo.faturamento,resumo.notas) !== null && observacao(resumo.ticketMedio).status === "observed"?formatarMoeda(resumo.ticketMedio):"Indisponível","Receita por documento"],
 ["Comercial","Clientes identificados",formatarNumero(resumo.clientesIdentificados,0),"Período aplicado"],
 ["Comercial","Lucro bruto coberto",resumo.faturamentoComCusto>0?formatarMoeda(resumo.lucroBruto):"Indisponível","Somente base com custo"],
 ["Comercial","Margem bruta coberta",resumo.faturamentoComCusto>0?formatarPercentual(resumo.margemBruta,1):"Indisponível","Somente base com custo"],
 ["Comercial","Cobertura de custo",resumo.faturamentoComCusto>0?formatarPercentual(resumo.coberturaCusto,1):"Indisponível","Não representa cobertura integral da fonte"]
 ];
}
export function linhasDominios360(dominos:readonly Dominio360Snapshot[]):Linha360[]{
 return dominos.flatMap<Linha360>(d=>d.estado==="ok"?d.linhas:[[d.titulo,"Disponibilidade",d.estado==="not-applicable"?"Não aplicável":d.estado==="loading"?"Consultando":"Indisponível","Sem valor confirmado"]]);
}

/** Shared ordering: priority bands never overlap; legacy risks default to medium. */
export function normalizarAlerta360(a: Alerta360): Alerta360 {
  const prioridade = a.prioridade ?? (a.nivel === "atencao" ? "media" : "baixa");
  const natureza = a.natureza ?? (a.nivel === "atencao" ? "risco" : "informativo");
  const base = prioridade === "alta" ? 300 : prioridade === "media" ? 200 : 100;
  const extra = typeof a.score === "number" && Number.isFinite(a.score)
    ? Math.max(0, Math.min(99, a.score - base)) : 0;
  return { ...a, prioridade, natureza, score: base + extra };
}
export function ordenarAlertas360(alertas: readonly Alerta360[]): Alerta360[] {
  return alertas.map(normalizarAlerta360).sort((a,b) =>
    (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id));
}
