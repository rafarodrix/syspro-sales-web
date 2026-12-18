import type { MetricaDeVendas } from "./vendas";

export type PreferenciasDashboard={
  metrica:MetricaDeVendas;
  metricaProdutos:"faturamento"|"lucro";
  metricaRentabilidade:"lucro"|"margem";
  diagnosticoAberto:boolean;
  mostrarRankings:boolean;
};

export const PREFERENCIAS_DASHBOARD_PADRAO:PreferenciasDashboard={
  metrica:"faturamento",metricaProdutos:"faturamento",metricaRentabilidade:"lucro",diagnosticoAberto:false,mostrarRankings:true,
};

/** Somente apresentação, nunca empresa, período ou resultado. */
export function lerPreferenciasDashboard(serializado:string|null,legado:string|null):PreferenciasDashboard{
  const base={...PREFERENCIAS_DASHBOARD_PADRAO,diagnosticoAberto:legado==="advanced"};
  if(!serializado)return base;
  try{
    const p:unknown=JSON.parse(serializado);
    if(!p||typeof p!=="object")return base;
    const v=p as Record<string,unknown>;
    return {
      metrica:v.metrica==="notas"||v.metrica==="ticket"||v.metrica==="faturamento"?v.metrica:base.metrica,
      metricaProdutos:v.metricaProdutos==="lucro"||v.metricaProdutos==="faturamento"?v.metricaProdutos:base.metricaProdutos,
      metricaRentabilidade:v.metricaRentabilidade==="margem"||v.metricaRentabilidade==="lucro"?v.metricaRentabilidade:base.metricaRentabilidade,
      diagnosticoAberto:typeof v.diagnosticoAberto==="boolean"?v.diagnosticoAberto:base.diagnosticoAberto,
      mostrarRankings:typeof v.mostrarRankings==="boolean"?v.mostrarRankings:base.mostrarRankings,
    };
  }catch{return base;}
}
