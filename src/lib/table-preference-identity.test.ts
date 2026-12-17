import { describe, expect, it } from "vitest";
import { chavesPreferenciaTabela } from "./table-preference-identity";

describe("identidade persistida da tabela", () => {
  it("separa identidade canônica do rótulo histórico exato e mantém o recorte", () => {
    const entrada = { usuarioId: "u1", reportScope: "u1:clientes", preferenceId: "clientes-ranking", legacyPreferenceId: "Ranking de clientes" };
    expect(chavesPreferenciaTabela({ ...entrada, unidade: true })).toEqual({
      preferenceKey: "syspro:report-table:v3:u1:clientes:clientes-ranking:unidade",
      legacyPreferenceKey: "syspro:report-table:v3:u1:clientes:Ranking de clientes:unidade",
    });
    expect(chavesPreferenciaTabela(entrada)).toEqual({
      preferenceKey: "syspro:report-table:v3:u1:clientes:clientes-ranking",
      legacyPreferenceKey: "syspro:report-table:v3:u1:clientes:Ranking de clientes",
    });
  });

  it("mantém a chave das tabelas que já usavam identificadores estáveis", () => {
    expect(chavesPreferenciaTabela({ reportScope: "u1:clientes", preferenceId: "clientes-rfm" })).toEqual({
      preferenceKey: "syspro:report-table:v3:u1:clientes:clientes-rfm", legacyPreferenceKey: null,
    });
    expect(chavesPreferenciaTabela({ usuarioId: "u1", preferenceId: "compras-produtos:empresa-1" })).toEqual({
      preferenceKey: 'syspro:report-table:v4:["u1","compras-produtos:empresa-1"]', legacyPreferenceKey: null,
    });
  });

  it("não mistura conta, visão ou unidade", () => {
    const base = { preferenceId: "clientes-ranking", legacyPreferenceId: "Ranking de clientes" };
    const chaves = ["u1:clientes", "u2:clientes", "u1:departamentos"].flatMap(reportScope => [true, false].map(unidade => chavesPreferenciaTabela({ ...base, reportScope, unidade })));
    expect(new Set(chaves.map(v => v.preferenceKey)).size).toBe(6);
    expect(new Set(chaves.map(v => v.legacyPreferenceKey)).size).toBe(6);
  });

  it("não persiste tabela avulsa sem sessão nem gera alias redundante", () => {
    expect(chavesPreferenciaTabela({ preferenceId: "avulsa" })).toEqual({ preferenceKey: null, legacyPreferenceKey: null });
    expect(chavesPreferenciaTabela({ preferenceId: "estavel", legacyPreferenceId: "estavel", reportScope: "u1:clientes" }).legacyPreferenceKey).toBeNull();
  });
});
