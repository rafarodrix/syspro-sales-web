import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  roles: new Map<string, string>(),
  sessionId: "admin-a",
  revoked: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth: { api: {} } }));
vi.mock("@/lib/api-route", () => ({
  autenticarApi: async () => ({ ok: true, value: { user: { id: mocks.sessionId, role: "admin" } } }),
  aplicarLimite: () => null,
  validarJson: async (request: Request) => ({ ok: true, value: await request.json() }),
}));
vi.mock("@/lib/database", () => ({
  prisma: {
    user: { findUnique: async ({ where }: { where: { id: string } }) => mocks.roles.has(where.id) ? { id: where.id, role: mocks.roles.get(where.id), email: "test@example.invalid" } : null },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const draft = new Map(mocks.roles);
      const tx = {
        user: {
          findUnique: async ({ where }: { where: { id: string } }) => draft.has(where.id) ? { role: draft.get(where.id) } : null,
          update: async ({ where, data }: { where: { id: string }; data: { role?: string } }) => { if (data.role) draft.set(where.id, data.role); },
          delete: async ({ where }: { where: { id: string } }) => { const role = draft.get(where.id); if (!role) throw Error("missing"); draft.delete(where.id); return { role }; },
          findMany: async () => Array.from(draft.values(), role => ({ role })),
        },
        session: { deleteMany: mocks.revoked },
      };
      const result = await fn(tx);
      mocks.roles = draft;
      return result;
    },
  },
}));
import { PATCH, DELETE } from "@/app/api/usuarios/route";

const patch = (id: string) => PATCH(new NextRequest("http://localhost/api/usuarios", { method: "PATCH", body: JSON.stringify({ id, roles: ["vendas"] }) }));
const remove = (id: string) => DELETE(new NextRequest("http://localhost/api/usuarios?id=" + id, { method: "DELETE" }));
describe("proteção transacional do último administrador", () => {
  beforeEach(() => { mocks.roles = new Map([["admin-a", "admin"]]); mocks.sessionId = "admin-a"; mocks.revoked.mockReset(); });
  it("rejeita rebaixamento do último administrador e preserva o perfil", async () => {
    expect((await patch("admin-a")).status).toBe(409);
    expect(mocks.roles.get("admin-a")).toBe("admin");
    expect(mocks.revoked).not.toHaveBeenCalled();
  });
  it("permite rebaixamento quando existe outro administrador", async () => {
    mocks.roles.set("admin-b", "admin");
    expect((await patch("admin-a")).status).toBe(200);
    expect(mocks.roles.get("admin-a")).toBe("vendas");
    expect(mocks.revoked).toHaveBeenCalledWith({ where: { userId: "admin-a" } });
  });
  it("rejeita exclusão da própria conta", async () => {
    expect((await remove("admin-a")).status).toBe(400);
    expect(mocks.roles.has("admin-a")).toBe(true);
  });
  it("permite excluir outro administrador quando permanece um", async () => {
    mocks.roles.set("admin-b", "admin");
    expect((await remove("admin-b")).status).toBe(200);
    expect(mocks.roles.has("admin-b")).toBe(false);
    expect(mocks.roles.get("admin-a")).toBe("admin");
  });
  it("protege o último administrador mesmo se uma autorização anterior estiver desatualizada", async () => {
    mocks.sessionId = "admin-antigo";
    expect((await remove("admin-a")).status).toBe(409);
    expect(mocks.roles.get("admin-a")).toBe("admin");
  });
});
