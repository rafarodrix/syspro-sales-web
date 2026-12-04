import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), update: vi.fn(), upsert: vi.fn(), setCookie: vi.fn(), revalidate: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn().mockResolvedValue(new Headers()), cookies: vi.fn().mockResolvedValue({ set: mocks.setCookie }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/database", () => ({ prisma: { user: { update: mocks.update }, systemSettings: { upsert: mocks.upsert } } }));
import { salvarModo, salvarAparenciaInstitucional } from "./appearance";

describe("autoridade de aparência", () => {
  beforeEach(() => vi.resetAllMocks());
  it.each([null, { user: { id: "u1", role: "vendas" } }])("nega escrita global sem privilégio", async session => {
    mocks.getSession.mockResolvedValue(session);
    expect(await salvarAparenciaInstitucional("indigo", "slate")).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("admin grava singleton e não altera usuário", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "admin", role: "admin" } });
    expect(await salvarAparenciaInstitucional("indigo", "slate")).toBe(true);
    expect(mocks.upsert).toHaveBeenCalledWith({ where: { id: "global" }, create: { id: "global", appearancePalette: "indigo", appearanceBase: "slate" }, update: { appearancePalette: "indigo", appearanceBase: "slate" } });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("modo pessoal pertence à sessão e não altera marca", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "u1", role: "vendas" } });
    expect(await salvarModo("dark", "u2")).toBe(false);
    expect(await salvarModo("dark", "u1")).toBe(true);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { appearanceMode: "dark" } });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("rejeita valores não permitidos", async () => {
    expect(await salvarModo("blue", "u1")).toBe(false);
    expect(await salvarAparenciaInstitucional("dark", "slate")).toBe(false);
    expect(await salvarAparenciaInstitucional("blue", "invalid")).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
