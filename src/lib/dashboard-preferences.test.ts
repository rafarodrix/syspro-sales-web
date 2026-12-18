import { describe,expect,it } from "vitest";
import { lerPreferenciasDashboard,PREFERENCIAS_DASHBOARD_PADRAO } from "./dashboard-preferences";
describe("preferências do dashboard",()=>{
  it("preserva expansão legada e aplica defaults para os campos novos",()=>{
    expect(lerPreferenciasDashboard(null,"advanced")).toEqual({...PREFERENCIAS_DASHBOARD_PADRAO,diagnosticoAberto:true});
  });
  it("prioriza preferências versionadas válidas sem recuperar campos inválidos",()=>{
    expect(lerPreferenciasDashboard('{"metrica":"ticket","metricaProdutos":"lucro","diagnosticoAberto":false,"mostrarRankings":false,"empresaId":"outra"}',"advanced")).toEqual({metrica:"ticket",metricaProdutos:"lucro",metricaRentabilidade:"lucro",diagnosticoAberto:false,mostrarRankings:false});
    expect(lerPreferenciasDashboard('{"metrica":"x","mostrarRankings":1}',null)).toEqual(PREFERENCIAS_DASHBOARD_PADRAO);
    expect(lerPreferenciasDashboard("{","advanced").diagnosticoAberto).toBe(true);
  });
});

it("restaura a métrica avançada sem persistir recortes de dados",()=>{
 expect(lerPreferenciasDashboard('{"metricaRentabilidade":"margem","empresaId":"outra"}',null)).toEqual({...PREFERENCIAS_DASHBOARD_PADRAO,metricaRentabilidade:"margem"});
 expect(lerPreferenciasDashboard('{"metricaRentabilidade":"receita"}',null).metricaRentabilidade).toBe("lucro");
});
