import {describe,it,expect} from "vitest";
import {escopoConsultasAutorizadas} from "./query-session-scope";
describe("identidade de autorização das consultas",()=>{
  const updatedAt=new Date("2026-12-17T00:00:00Z");
  const empresas=[{id:"a",updatedAt,grupo:{id:"grupo",updatedAt}},{id:"b",updatedAt}];
  const chave=escopoConsultasAutorizadas("sessao","usuario","supervisor",empresas);
  it("é estável em navegação e independente da ordem das empresas autorizadas",()=>{
    expect(escopoConsultasAutorizadas("sessao","usuario","supervisor",[...empresas].reverse())).toBe(chave);
  });
  it("troca com sessão, usuário, perfil, revogação ou revisão da conexão",()=>{
    expect(escopoConsultasAutorizadas("outra","usuario","supervisor",empresas)).not.toBe(chave);
    expect(escopoConsultasAutorizadas("sessao","outro","supervisor",empresas)).not.toBe(chave);
    expect(escopoConsultasAutorizadas("sessao","usuario","vendas",empresas)).not.toBe(chave);
    expect(escopoConsultasAutorizadas("sessao","usuario","supervisor",empresas.slice(0,1))).not.toBe(chave);
    const revisada=[{...empresas[0],grupo:{id:"grupo",updatedAt:new Date(updatedAt.getTime()+1000)}},empresas[1]];
    expect(escopoConsultasAutorizadas("sessao","usuario","supervisor",revisada)).not.toBe(chave);
  });
});
