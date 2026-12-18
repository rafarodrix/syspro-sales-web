import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("resumo operacional de latência", () => {
  it("agrega latência, cache e conciliação sem publicar dados privados", () => {
    const input = [
      {event:"syspro_http",dominio:"estoque",route:"/kardex",durationMs:20,success:true,empresa:"privada"},
      {event:"syspro_http",dominio:"estoque",route:"/kardex",durationMs:100,success:false},
      {event:"syspro_cache_state",dominio:"estoque",entradas:4,peso:120,ativos:2,rssBytes:1024,expiradas:1},
      {event:"syspro_cache_state",dominio:"estoque",entradas:2,peso:50,ativos:1,rssBytes:2048,expiradas:2,removidasPorLimite:1},
      {event:"syspro_kardex_cobertura_horas",dominio:"estoque",movimentos:12,chavesConciliadas:8},
      {event:"syspro_kardex_cobertura_horas",dominio:"estoque",movimentos:4,chavesConciliadas:3},
      {event:"syspro_http",dominio:"estoque",route:"/kardex?token=secreto",durationMs:10},
    ].map(item=>JSON.stringify(item)).join("\n");
    const output=execFileSync(process.execPath,["scripts/resumir-latencia-syspro.mjs"],{input,encoding:"utf8"});
    expect(output).not.toMatch(/privada|secreto/);
    const records=output.trim().split("\n").map(line=>JSON.parse(line));
    expect(records[0]).toMatchObject({total:2,falhas:1,p50Ms:20,p95Ms:100});
    expect(records[1]).toMatchObject({entradasMax:4,ativosMax:2,rssProcessoMaxBytes:2048,expiradas:3,removidasPorLimite:1});
    expect(records[2]).toMatchObject({movimentos:16,chavesConciliadas:11});
  });
});
