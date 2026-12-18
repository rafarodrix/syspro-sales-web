import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), aplicarLimite: vi.fn(), count: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { empresa: { count: mocks.count }, preferenciaTabela: { findUnique: mocks.findUnique, create: mocks.create, updateMany: mocks.updateMany } } }));
vi.mock("@/lib/api-route", () => ({ aplicarLimite: mocks.aplicarLimite }));
import { loadPresentationPreference, savePresentationPreference } from "./presentation-preferences";
import { DASHBOARD_PRESENTATION_KEY, reportPresentationKey, normalizePresentationValue, scopedPresentationKey, parseScopedPresentationKey, readParticipantesPresentation } from "@/lib/presentation-preferences";
import { PREFERENCIAS_DASHBOARD_PADRAO } from "@/lib/dashboard-preferences";

const key = "presentation:v1:report:curva-abc:dimensao";
describe("preferências autenticadas de apresentação", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "conta-a" } });
    mocks.aplicarLimite.mockReturnValue(null);
    mocks.findUnique.mockResolvedValue(null);
    mocks.count.mockResolvedValue(2);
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

describe("preferências por escopo empresarial", () => {
  const scoped = scopedPresentationKey("conta-a:curva-abc", "conta-a", "xyz", ["b", "a"])!;
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "conta-a", role: "supervisor" } });
    mocks.aplicarLimite.mockReturnValue(null);
    mocks.findUnique.mockResolvedValue(null);
    mocks.count.mockResolvedValue(2);
  });
  it("canoniza a seleção por conjunto exato, não por rótulo ou posição", () => {
    expect(scopedPresentationKey("conta-a:curva-abc", "conta-a", "xyz", ["a", "b", "a"])).toBe(scoped);
    expect(parseScopedPresentationKey(scoped)).toEqual({field:"curva-abc:xyz",companies:["a","b"]});
    expect(scopedPresentationKey("conta-b:curva-abc", "conta-a", "xyz", ["a"])).toBeNull();
    expect(scopedPresentationKey("conta-a:curva-abc", "conta-a", "xyz", [])).toBeNull();
    expect(scopedPresentationKey("conta-a:clientes", "conta-a", "comparativo:produto", ["a"])).toBeNull();
    expect(normalizePresentationValue(scoped, "26")).toBe("26");
    expect(normalizePresentationValue(scoped, "13")).toBeNull();
  });
  it("verifica empresas ativas e vínculo antes de migrar ou escrever", async () => {
    expect(await loadPresentationPreference("conta-a", scoped, "26")).toEqual({ok:true,valor:"26"});
    expect(mocks.count).toHaveBeenCalledWith({where:{id:{in:["a","b"]},ativa:true,usuarios:{some:{userId:"conta-a"}}}});
    mocks.count.mockResolvedValue(1);
    mocks.findUnique.mockClear();
    expect(await loadPresentationPreference("conta-a", scoped, "12")).toEqual({ok:false});
    expect(await savePresentationPreference("conta-a", scoped, "12", "26")).toEqual({ok:false});
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("não permite sincronizar produto de empresa externa ou carregar outra conta", async () => {
    const key = scopedPresentationKey("conta-a:departamentos", "conta-a", "participantes", ["a","b"])!;
    const value = {produtos:[JSON.stringify(["a","001","UN"])],departamentos:["Peças"],agrupamento:"mes"};
    expect(normalizePresentationValue(key,JSON.stringify(value))).toBe(JSON.stringify(value));
    expect(normalizePresentationValue(key,JSON.stringify({...value,produtos:[JSON.stringify(["c","001","UN"])]}))).toBeNull();
    expect(await loadPresentationPreference("conta-b",key,JSON.stringify(value))).toEqual({ok:false});
    expect(mocks.count).not.toHaveBeenCalled();
    // Legado não sincronizável ainda restringe a seleção no dispositivo.
    const old = {...value,produtos:Array.from({length:101},(_,i)=>"produto-"+i)};
    expect(normalizePresentationValue(key,JSON.stringify(old))).toBeNull();
    expect(readParticipantesPresentation(JSON.stringify(old))).toEqual(old);
  });
  it("preserva seleção confirmada de outro dispositivo sobre o fallback local", async () => {
    mocks.findUnique.mockResolvedValue({configuracao:"26"});
    expect(await loadPresentationPreference("conta-a",scoped,"8")).toEqual({ok:true,valor:"26"});
    expect(mocks.create).not.toHaveBeenCalled();
    mocks.updateMany.mockResolvedValue({count:0});
    expect(await savePresentationPreference("conta-a",scoped,"12","8")).toEqual({ok:false,conflito:true});
  });
});
