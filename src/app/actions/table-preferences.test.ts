import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn(), aplicarLimite: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { preferenciaTabela: { findUnique: mocks.findUnique, create: mocks.create, upsert: mocks.upsert } } }));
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

  describe("migração compatível de identidade", () => {
    const destino = "syspro:report-table:v3:u1:clientes:clientes-ranking:unidade";
    const origem = "syspro:report-table:v3:u1:clientes:Ranking de clientes:unidade";
    const registro = { configuracao: JSON.stringify(configuracao) };

    it("prioriza a chave canônica e não consulta nem grava a legada", async () => {
      mocks.findUnique.mockResolvedValueOnce(registro);
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao });
      expect(mocks.findUnique).toHaveBeenCalledTimes(1);
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("copia todas as preferências da origem apenas quando o destino não existe", async () => {
      const completa = { ...configuracao, modoVisualizacao: "lista" as const, hiddenColumnIds: ["valor"] };
      mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ configuracao: JSON.stringify(completa) });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: completa });
      expect(mocks.findUnique).toHaveBeenNthCalledWith(2, { where: { userId_tabela: { userId: "u1", tabela: origem } } });
      expect(mocks.create).toHaveBeenCalledWith({ data: { userId: "u1", tabela: destino, configuracao: expect.any(String) } });
      expect(JSON.parse(mocks.create.mock.calls[0][0].data.configuracao)).toEqual(completa);
      expect(mocks.upsert).not.toHaveBeenCalled();
    });

    it("não cria quando ambas as chaves não existem", async () => {
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: null });
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("não recorre ao legado se a chave canônica estiver inválida", async () => {
      mocks.findUnique.mockResolvedValueOnce({ configuracao: "{}" });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: false });
      expect(mocks.findUnique).toHaveBeenCalledTimes(1);
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("não grava legado inválido", async () => {
      mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ configuracao: "{}" });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: false });
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("não copia preferência da conta de outro usuário", async () => {
      expect(await carregarPreferenciaTabela("u2", destino, origem)).toEqual({ ok: false });
      expect(mocks.findUnique).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("respeita a preferência gravada concorrentemente no destino", async () => {
      const concorrente = { ...configuracao, size: 50 };
      mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(registro).mockResolvedValueOnce({ configuracao: JSON.stringify(concorrente) });
      mocks.create.mockRejectedValueOnce({ code: "P2002" });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: concorrente });
      expect(mocks.upsert).not.toHaveBeenCalled();
    });

    it("não mascara falha de leitura como ausência", async () => {
      mocks.findUnique.mockRejectedValueOnce(new Error("Banco indisponível"));
      await expect(carregarPreferenciaTabela("u1", destino, origem)).rejects.toThrow("Banco indisponível");
      expect(mocks.findUnique).toHaveBeenCalledTimes(1);
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("não grava a migração sob limite de escrita", async () => {
      mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(registro);
      mocks.aplicarLimite.mockReturnValueOnce(null).mockReturnValueOnce({ status: 429 });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: false });
      expect(mocks.create).not.toHaveBeenCalled();
    });
  });

  it("respeita limite de requisições", async () => {
    mocks.aplicarLimite.mockReturnValue({ status: 429 });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao)).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
