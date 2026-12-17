import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { camposPreferenciaTabela, serializarPreferenciaTabela, type ConfiguracaoTabela } from "@/lib/preferencias-tabela";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), aplicarLimite: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { preferenciaTabela: { findUnique: mocks.findUnique, create: mocks.create, updateMany: mocks.updateMany } } }));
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
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, null, [...camposPreferenciaTabela])).toEqual({ ok: false });
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("nega acesso às preferências de outra conta", async () => {
    expect(await carregarPreferenciaTabela("u2", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u2", "vendas", configuracao, null, [...camposPreferenciaTabela])).toEqual({ ok: false });
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("retorna configuração inexistente sem criar registro", async () => {
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: true, configuracao: null, revisao: null });
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { userId_tabela: { userId: "u1", tabela: "vendas" } } });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("recupera configuração válida da conta autenticada", async () => {
    mocks.findUnique.mockResolvedValue({ configuracao: JSON.stringify(configuracao) });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: true, configuracao, revisao: expect.any(String) });
  });

  it.each(["{", "null", "[]", "{}"])("distingue preferência inválida de ausência: %s", async (dados) => {
    mocks.findUnique.mockResolvedValue({ configuracao: dados });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("grava por chave composta e não confia em usuário do payload", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, null, [...camposPreferenciaTabela])).toEqual({ ok: true, revisao: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(mocks.create).toHaveBeenCalledWith({ data: { userId: "u1", tabela: "vendas", configuracao: serializarPreferenciaTabela(configuracao) } });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it.each([0, 79, 721, Infinity])("rejeita largura inválida: %s", async (largura) => {
    expect(await salvarPreferenciaTabela("u1", "vendas", { ...configuracao, larguras: { nome: largura } }, null, ["larguras"])).toEqual({ ok: false });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejeita paginação, chave e propriedades inválidas", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", { ...configuracao, size: 999 }, null, ["size"])).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "", configuracao, null, ["size"])).toEqual({ ok: false });
    const adulterada = { ...configuracao, userId: "u2" };
    expect(await salvarPreferenciaTabela("u1", "vendas", adulterada, null, ["size"])).toEqual({ ok: false });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  describe("migração compatível de identidade", () => {
    const destino = "syspro:report-table:v3:u1:clientes:clientes-ranking:unidade";
    const origem = "syspro:report-table:v3:u1:clientes:Ranking de clientes:unidade";
    const registro = { configuracao: JSON.stringify(configuracao) };

    it("prioriza a chave canônica e não consulta nem grava a legada", async () => {
      mocks.findUnique.mockResolvedValueOnce(registro);
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao, revisao: expect.any(String) });
      expect(mocks.findUnique).toHaveBeenCalledTimes(1);
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("copia todas as preferências da origem apenas quando o destino não existe", async () => {
      const completa = { ...configuracao, modoVisualizacao: "lista" as const, hiddenColumnIds: ["valor"] };
      mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ configuracao: JSON.stringify(completa) });
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: completa, revisao: expect.any(String) });
      expect(mocks.findUnique).toHaveBeenNthCalledWith(2, { where: { userId_tabela: { userId: "u1", tabela: origem } } });
      expect(mocks.create).toHaveBeenCalledWith({ data: { userId: "u1", tabela: destino, configuracao: expect.any(String) } });
      expect(JSON.parse(mocks.create.mock.calls[0][0].data.configuracao)).toEqual(completa);
      expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it("não cria quando ambas as chaves não existem", async () => {
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: null, revisao: null });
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
      expect(await carregarPreferenciaTabela("u1", destino, origem)).toEqual({ ok: true, configuracao: concorrente, revisao: expect.any(String) });
      expect(mocks.updateMany).not.toHaveBeenCalled();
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
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, null, [...camposPreferenciaTabela])).toEqual({ ok: false });
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});

describe("concorrência e versão de preferências", () => {
  const bruto = serializarPreferenciaTabela(configuracao);
  const revisao = createHash("sha256").update(bruto).digest("hex");
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "u1" } });
    mocks.aplicarLimite.mockReturnValue(null);
    mocks.findUnique.mockResolvedValue({ configuracao: bruto });
    mocks.updateMany.mockResolvedValue({ count: 1 });
  });
  it("muda somente a fatia solicitada usando comparação atômica dos bytes persistidos", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", { ...configuracao, size: 50, density: "confortavel" }, revisao, ["size"])).toMatchObject({ ok: true });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", tabela: "vendas", configuracao: bruto },
      data: { configuracao: serializarPreferenciaTabela({ ...configuracao, size: 50 }) },
    });
  });
  it("rejeita uma revisão obsoleta sem gravar", async () => {
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, "0".repeat(64), ["size"])).toEqual({ ok: false, conflito: true });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("detecta alteração entre leitura e escrita", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, revisao, ["size"])).toEqual({ ok: false, conflito: true });
  });
  it("detecta criação simultânea", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockRejectedValue({ code: "P2002" });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, null, ["size"])).toEqual({ ok: false, conflito: true });
  });
  it("reconhece a versão 1 explícita e mantém formato compatível ao gravar", async () => {
    const dados = JSON.stringify({ ...configuracao, schemaVersion: 1 });
    mocks.findUnique.mockResolvedValue({ configuracao: dados });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toMatchObject({ ok: true, configuracao: { schemaVersion: 1 } });
    expect(serializarPreferenciaTabela({ ...configuracao, schemaVersion: 1 })).toBe(bruto);
  });
  it("rejeita versão futura, campos duplicados e revisão inválida", async () => {
    mocks.findUnique.mockResolvedValue({ configuracao: JSON.stringify({ ...configuracao, schemaVersion: 99 }) });
    expect(await carregarPreferenciaTabela("u1", "vendas")).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, revisao, ["size", "size"])).toEqual({ ok: false });
    expect(await salvarPreferenciaTabela("u1", "vendas", configuracao, "invalid", ["size"])).toEqual({ ok: false });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});
