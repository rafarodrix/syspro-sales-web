import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), aplicarLimite: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { preferenciaTabela: { findUnique: mocks.findUnique, create: mocks.create, updateMany: mocks.updateMany } } }));
vi.mock("@/lib/api-route", () => ({ aplicarLimite: mocks.aplicarLimite }));
import { loadPresentationPreference, savePresentationPreference } from "./presentation-preferences";
import { DASHBOARD_PRESENTATION_KEY, reportPresentationKey, normalizePresentationValue } from "@/lib/presentation-preferences";
import { PREFERENCIAS_DASHBOARD_PADRAO } from "@/lib/dashboard-preferences";

const key = "presentation:v1:report:curva-abc:dimensao";
describe("preferências autenticadas de apresentação", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "conta-a" } });
    mocks.aplicarLimite.mockReturnValue(null);
    mocks.findUnique.mockResolvedValue(null);
  });
  it("nega outra conta, sessão ausente e chaves externas ao contrato", async () => {
    expect(await loadPresentationPreference("conta-b", key, "xyz")).toEqual({ ok: false });
    expect(await savePresentationPreference("conta-b", key, "xyz", null)).toEqual({ ok: false });
    expect(await loadPresentationPreference("conta-a", "workspace:report-shortcuts:v1", "xyz")).toEqual({ ok: false });
    mocks.getSession.mockResolvedValue(null);
    expect(await loadPresentationPreference("conta-a", key, "xyz")).toEqual({ ok: false });
    expect(await savePresentationPreference("conta-a", key, "xyz", null)).toEqual({ ok: false });
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("migra apenas um destino inexistente com valor válido", async () => {
    expect(await loadPresentationPreference("conta-a", key, "xyz")).toEqual({ ok: true, valor: "xyz" });
    expect(mocks.create).toHaveBeenCalledWith({ data: { userId: "conta-a", tabela: key, configuracao: "xyz" } });
    mocks.create.mockClear();
    expect(await loadPresentationPreference("conta-a", key, "marcas")).toEqual({ ok: true, valor: null });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("preserva o valor canônico diante de um legado divergente e de migração simultânea", async () => {
    mocks.findUnique.mockResolvedValueOnce({ configuracao: "fornecedor" });
    expect(await loadPresentationPreference("conta-a", key, "xyz")).toEqual({ ok: true, valor: "fornecedor" });
    expect(mocks.create).not.toHaveBeenCalled();
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ configuracao: "produto" });
    mocks.create.mockRejectedValueOnce({ code: "P2002" });
    expect(await loadPresentationPreference("conta-a", key, "xyz")).toEqual({ ok: true, valor: "produto" });
  });
  it("não trata valor desconhecido armazenado como ausência", async () => {
    mocks.findUnique.mockResolvedValue({ configuracao: "legado-invalido" });
    expect(await loadPresentationPreference("conta-a", key, "xyz")).toEqual({ ok: false });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("rejeita alteração concorrente e nunca sobrescreve sem revisão", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    expect(await savePresentationPreference("conta-a", key, "fornecedor", "produto")).toEqual({ ok: false, conflito: true });
    expect(mocks.updateMany).toHaveBeenCalledWith({ where: { userId: "conta-a", tabela: key, configuracao: "produto" }, data: { configuracao: "fornecedor" } });
    mocks.create.mockRejectedValueOnce({ code: "P2002" });
    expect(await savePresentationPreference("conta-a", key, "xyz", null)).toEqual({ ok: false, conflito: true });
  });
  it("aceita somente opções da dimensão e preferências de apresentação do dashboard", () => {
    expect(reportPresentationKey("conta-a:curva-abc", "conta-a", "dimensao")).toBe(key);
    expect(reportPresentationKey("conta-b:curva-abc", "conta-a", "dimensao")).toBeNull();
    expect(normalizePresentationValue(key, "marcas")).toBeNull();
    expect(normalizePresentationValue(DASHBOARD_PRESENTATION_KEY, JSON.stringify(PREFERENCIAS_DASHBOARD_PADRAO))).toBe(JSON.stringify(PREFERENCIAS_DASHBOARD_PADRAO));
    expect(normalizePresentationValue(DASHBOARD_PRESENTATION_KEY, JSON.stringify({ ...PREFERENCIAS_DASHBOARD_PADRAO, empresaId: "outra" }))).toBeNull();
  });
});
