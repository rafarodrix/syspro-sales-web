import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), aplicarLimite: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { preferenciaTabela: { findUnique: mocks.findUnique, upsert: mocks.upsert } } }));
vi.mock("@/lib/api-route", () => ({ aplicarLimite: mocks.aplicarLimite }));

import { carregarPreferenciaTabela, salvarPreferenciaTabela } from "./table-preferences";

const configuracao: ConfiguracaoTabela = {
  sort: { id: "valor", descending: true }, size: 25, density: "compacta",
  hiddenColumnIds: [], ordemColunas: ["nome", "valor"], larguras: { nome: 240 },
};

describe("preferências de tabela", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "u1" } });
    mocks.aplicarLimite.mockReturnValue(null);
    mocks.findUnique.mockResolvedValue(null);
  });

  it("nega leitura e escrita sem sessão", async () => {
    mocks.getSession.mockResolvedValue(null);
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao)).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("nega acesso às preferências de outra conta", async () => {
    expect(await carregarPreferenciaTabela("u2", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u2", "vendas", configuracao)).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("retorna configuração inexistente sem criar registro", async () => {
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: true, configuracao: null });
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { userId_tabela: { userId: "u1", tabela: "vendas" } } });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("recupera configuração válida da conta autenticada", async () => {
    mocks.findUnique.mockResolvedValue({ configuracao: JSON.stringify(configuracao) });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: true, configuracao });
  });

  it.each(["{", "null", "[]", "{}"])("distingue preferência inválida de ausência: %s", async (dados) => {
    mocks.findUnique.mockResolvedValue({ configuracao: dados });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("grava por chave composta e não confia em usuário do payload", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao)).toBe(true);
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { userId_tabela: { userId: "u1", tabela: "vendas" } },
      create: { userId: "u1", tabela: "vendas", configuracao: JSON.stringify(configuracao) },
      update: { configuracao: JSON.stringify(configuracao) },
    });
  });

  it.each([0, 79, 721, Infinity])("rejeita largura inválida: %s", async (largura) => {
    expect(await salvarPreferenciaTabela("u1", "vendas", { ...configuracao, larguras: { nome: largura } })).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("rejeita paginação, chave e propriedades inválidas", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", { ...configuracao, size: 999 })).toBe(false);
    expect(await salvarPreferenciaTabela("u1", "", configuracao)).toBe(false);
    const adulterada = { ...configuracao, userId: "u2" };
    expect(await salvarPreferenciaTabela("u1", "vendas", adulterada)).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("respeita limite de requisições", async () => {
    mocks.aplicarLimite.mockReturnValue({ status: 429 });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao)).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
