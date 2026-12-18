import { indicadoresComerciais } from "@/lib/analytics-contract";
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
  impacto?:number;
  tipoImpacto?:"capital"|"vencido"|"variacao-receita"|"prejuizo"|"receita-historica";
  acao?:string;
  evidencias?: { rotulo:string; referencia?:string; valor?:number; detalhe:string }[];
  totalEvidencias?:number;
};
export type Dominio360Snapshot = {id:string;titulo:string;estado:"loading"|"error"|"ok"|"not-applicable";linhas:Linha360[];alertas:Alerta360[]};
export function indicadoresEficiencia360(resumo:ResumoVendas){
 return [
  {rotulo:"Taxa de desconto",valor:resumo.faturamentoBruto>0?formatarPercentual(resumo.taxaDesconto,1):"Indisponível",detalhe:formatarMoeda(resumo.descontos),definicao:"Descontos divididos pelo faturamento bruto, com base positiva."},
  {rotulo:"Clientes recorrentes",valor:resumo.clientesIdentificados>0?formatarPercentual(resumo.percentualRecorrencia,1):"Indisponível",detalhe:`${resumo.clientesRecorrentes} de ${resumo.clientesIdentificados} identificados`,definicao:"Clientes identificados com duas ou mais notas no recorte, divididos pelos clientes identificados."},
  {rotulo:"Impacto do frete",valor:resumo.faturamento>0?formatarPercentual(resumo.taxaFrete,1):"Indisponível",detalhe:formatarMoeda(resumo.frete),definicao:"Frete dividido pelo faturamento, com base positiva."},
 ];
}
export function linhasComerciais360(resumo:ResumoVendas|null):Linha360[] {
 if(!resumo)return [["Comercial","Disponibilidade","Indisponível","Consulta de vendas sem resultado válido"]];
 const indicadores = indicadoresComerciais(resumo);
 return [
 ["Comercial","Faturamento",formatarMoeda(resumo.faturamento),"Período aplicado"],
 ["Comercial","Documentos faturados",formatarNumero(resumo.notas,0),"Chaves distintas de nota"],
 ["Comercial","Ticket médio",indicadores.ticket.status === "observed"?formatarMoeda(indicadores.ticket.value):"Indisponível","Receita por documento"],
 ["Comercial","Clientes identificados",indicadores.clientesIdentificados.status==="observed"?formatarNumero(indicadores.clientesIdentificados.value,0):"Indisponível","Identidade aproximada pelo nome"],
 ["Comercial","Produtos por pedido",indicadores.produtosPorPedido.status==="observed"?formatarNumero(indicadores.produtosPorPedido.value,1):"Indisponível","Média de produtos distintos por documento"],
 ["Comercial","Lucro bruto coberto",indicadores.lucroBruto.status==="observed"?formatarMoeda(indicadores.lucroBruto.value):"Indisponível","Somente base com custo"],
 ["Comercial","Margem bruta coberta",indicadores.margemBruta.status==="observed"?formatarPercentual(indicadores.margemBruta.value,1):"Indisponível","Somente base com custo"],
 ["Comercial","Cobertura de custo",indicadores.coberturaCusto.status==="observed"?formatarPercentual(indicadores.coberturaCusto.value,1):"Indisponível","Não representa cobertura integral da fonte"],
 ...indicadoresEficiencia360(resumo).map((i):Linha360=>["Comercial",i.rotulo,i.valor,i.definicao+" · "+i.detalhe])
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

export const COLUNAS_EXECUTIVAS_360=["Domínio","Indicador","Valor","Contexto"] as const;
export const OBSERVACOES_EXECUTIVAS_360="Resumo dos indicadores e distribuições disponíveis. Valores de estoque e títulos restritos ao recorte; não representa balanço patrimonial ou fluxo de caixa. Séries e detalhes completos permanecem nos relatórios. Impactos de naturezas distintas não são somáveis.";
export function linhasExecutivas360({empresa,periodo,comparacao,resumo,anterior,dominios,alertas}:{
 empresa:string;periodo:{inicial:string;final:string};comparacao:{inicial:string;final:string};resumo:ResumoVendas|null;anterior:ResumoVendas|null;dominios:readonly Dominio360Snapshot[];alertas:readonly Alerta360[];
}):Linha360[]{
 const janela=(p:{inicial:string;final:string})=>p.inicial+" a "+p.final;
 return [
  ["Consulta","Empresa",empresa,"Escopo aplicado"],
  ["Consulta","Período atual",janela(periodo),"Escopo aplicado"],
  ["Consulta","Período de comparação",janela(comparacao),anterior?"Disponível":"Indisponível"],
  ...linhasComerciais360(resumo),
  ...(anterior?linhasComerciais360(anterior).map(([,indicador,valor,contexto]):Linha360=>["Comercial — comparação",indicador,valor,contexto]):[]),
  ...linhasDominios360(dominios),
  ...ordenarAlertas360(alertas).map((a):Linha360=>[a.dominio,a.titulo,a.nivel==="atencao"?"Atenção":"Informativo",[a.detalhe,a.acao?`Ação sugerida: ${a.acao}`:""].filter(Boolean).join(" · ")]),
  ["Consulta","Limitações","Resumo executivo",OBSERVACOES_EXECUTIVAS_360],
 ];
}
