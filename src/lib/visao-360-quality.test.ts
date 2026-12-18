import { describe,it,expect } from "vitest";
import { linhasDominios360, linhasComerciais360, ordenarAlertas360, linhasExecutivas360, COLUNAS_EXECUTIVAS_360 } from "./visao-360-export";
import { obterPerfisAcesso, temPermissao } from "./role-permissions";
import { faixasAging, normalizarTitulo, resumirTitulos } from "./titulos";
describe("gates da Visão 360",()=>{
 it("não promove propriedades herdadas a perfis",()=>{expect(obterPerfisAcesso(["constructor","__proto__","vendas"])).toEqual(["vendas"]);expect(temPermissao("constructor","relatorios:visualizar")).toBe(false);});
 it("não transforma indisponibilidade em zero",()=>{expect(linhasComerciais360(null)[0][2]).toBe("Indisponível");expect(linhasDominios360([{id:"pagar",titulo:"Pagar",estado:"error",linhas:[],alertas:[]}])[0][2]).toBe("Indisponível");});
 it("reconcilia aging com saldo aberto",()=>{const hoje=new Date("2026-12-04T12:00:00Z");const itens=[normalizarTitulo({titulo_valor:100,titulo_dt_vencimento:"2026-11-01"},hoje),normalizarTitulo({titulo_valor:200,titulo_dt_vencimento:"2026-12-20"},hoje)];expect(resumirTitulos(itens).emAberto).toBe(300);expect(faixasAging(itens).reduce((s,f)=>s+f.valor,0)).toBe(300);});
});

it("preserva faixas globais e classifica riscos legados",()=>{
 const base={titulo:"Sinal",detalhe:"",href:"/dashboard",nivel:"atencao" as const,dominio:"Estoque"};
 const alertas=ordenarAlertas360([
  {...base,id:"estoque"},
  {...base,id:"comercial",prioridade:"baixa",score:999},
  {...base,id:"financeiro",prioridade:"alta",score:NaN},
 ]);
 expect(alertas.map(a=>[a.id,a.score])).toEqual([["financeiro",300],["estoque",200],["comercial",199]]);
});

it("gera um único resumo executivo com recorte, disponibilidade e alertas",()=>{
 const periodo={inicial:"2026-12-01",final:"2026-12-17"};
 const linhas=linhasExecutivas360({empresa:"Empresa A",periodo,comparacao:{inicial:"2026-11-01",final:"2026-11-17"},resumo:null,anterior:null,dominios:[{id:"pagar",titulo:"Pagar",estado:"error",linhas:[],alertas:[]}],alertas:[{id:"sinal",titulo:"Sinal",detalhe:"Contexto",nivel:"atencao",dominio:"Comercial",href:"/dashboard"}]});
 expect(linhas.every(l=>l.length===COLUNAS_EXECUTIVAS_360.length)).toBe(true);
 expect(linhas).toContainEqual(["Consulta","Empresa","Empresa A","Escopo aplicado"]);
 expect(linhas).toContainEqual(["Consulta","Período de comparação","2026-11-01 a 2026-11-17","Indisponível"]);
 expect(linhas).toContainEqual(["Pagar","Disponibilidade","Indisponível","Sem valor confirmado"]);
 expect(linhas).toContainEqual(["Comercial","Sinal","Atenção","Contexto"]);
});
