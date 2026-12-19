import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { normalizarTitulo } from "@/lib/titulos";

const mocks = vi.hoisted(() => ({
  autorizado: true,
  empresaPermitida: true,
  obterTitulos: vi.fn(),
}));
vi.mock("@/lib/api-route", () => ({
  autenticarApi: async () => mocks.autorizado
    ? { ok: true, value: { user: { id: "u" } } }
    : { ok: false, response: Response.json({ error: "Sem acesso" }, { status: 403 }) },
  aplicarLimite: () => null,
  buscarEmpresaAutorizada: async (_session: unknown, id: string) =>
    mocks.empresaPermitida && id === "a"
      ? { id: "a", razaoSocial: "Empresa A", empresaCodigo: "01" } : null,
  validarJson: async (request: Request, schema: { safeParse: (body: unknown) => { success: boolean; data?: unknown } }) => {
    const parsed = schema.safeParse(await request.json());
    return parsed.success
      ? { ok: true, value: parsed.data }
      : { ok: false, response: Response.json({ error: "Parâmetros inválidos" }, { status: 400 }) };
  },
}));
vi.mock("@/lib/operacoes-service", () => ({ obterTitulos: mocks.obterTitulos }));
vi.mock("@/lib/config-syspro", () => ({
  resolverConfiguracaoSyspro: () => ({ baseUrl: "http://localhost:8080" }),
}));

import { POST } from "./route";

const linhaAberta = normalizarTitulo({
  empresa_codigo: "01", titulo_numero: "PARCIAL", cliente_nome: "CLIENTE",
  titulo_valor: 100, titulo_vlr_pago: 30, titulo_dt_vencimento: "2027-01-15",
}, new Date("2026-12-18T12:00:00Z"));
const linhaBaixada = normalizarTitulo({
  empresa_codigo: "01", titulo_numero: "PARCIAL", cliente_nome: "CLIENTE",
  titulo_valor: 30, titulo_vlr_pago: 30, titulo_dt_baixa: "2026-12-17",
}, new Date("2026-12-18T12:00:00Z"));

const consultar = (campos: Record<string, unknown> = {}) =>
  POST(new Request("http://localhost/api/financeiro/titulos", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      empresaId: "a", categoria: "receber", modo: "aberto",
      dtInicial: "2025-01-01", dtFinal: "2026-12-18", ...campos,
    }),
  }) as NextRequest);

describe("REP01/05 — endpoint financeiro e baixa parcial", () => {
  beforeEach(() => {
    mocks.autorizado = true;
    mocks.empresaPermitida = true;
    mocks.obterTitulos.mockReset().mockResolvedValue({
      itens: [linhaAberta, linhaBaixada],
      consultadoEm: "2026-12-18T12:00:00.000Z",
      ignoradosPorEmpresa: 0,
    });
  });
  it("mantém intervalo longo e envia somente empresa autorizada ao serviço", async () => {
    const result = await consultar();
    expect(result.status).toBe(200);
    expect(mocks.obterTitulos).toHaveBeenCalledWith(expect.objectContaining({
      categoria: "receber", dtInicial: "2025-01-01", dtFinal: "2026-12-18",
      empresa: expect.objectContaining({ id: "a" }),
    }));
    const body = await result.json();
    expect(body.itens).toHaveLength(1);
    expect(body.resumo.emAberto).toBe(70);
    expect(body.empresaId).toBe("a");
  });
  it("não declara quitação por existência de outra baixa do documento", async () => {
    const result = await consultar({ modo: "todos" });
    expect(result.status).toBe(200);
    const body = await result.json();
    expect(body.itens).toHaveLength(2);
    expect(body.resumo.emAberto).toBe(70);
    expect(body.resumo.valorPago).toBe(60);
    expect(result.headers.get("cache-control")).toContain("no-store");
  });
  it("nega empresa não autorizada sem chamar a integração", async () => {
    mocks.empresaPermitida = false;
    expect((await consultar()).status).toBe(403);
    expect(mocks.obterTitulos).not.toHaveBeenCalled();
  });
  it("nega acesso sem autorização antes de consultar a empresa", async () => {
    mocks.autorizado = false;
    expect((await consultar()).status).toBe(403);
    expect(mocks.obterTitulos).not.toHaveBeenCalled();
  });
  it("rejeita consulta multiempresa sem executar o serviço", async () => {
    expect((await consultar({ empresaId: "todas" })).status).toBe(400);
    expect(mocks.obterTitulos).not.toHaveBeenCalled();
  });
});
