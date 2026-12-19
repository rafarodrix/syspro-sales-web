import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ pagar: vi.fn(), receber: vi.fn(), producao: vi.fn() }));
vi.mock("@/lib/syspro-api", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/syspro-api")>(),
  consultarTitulosPagar: mocks.pagar, consultarTitulosReceber: mocks.receber, consultarProducao: mocks.producao,
}));
import { obterTitulos, obterProducao } from "./operacoes-service";
import { invalidarCachesSyspro, chaveConsultaSyspro } from "./syspro-cache-policy";
const empresa = { id: "a", empresaCodigo: "01", cnpj: "123", razaoSocial: "A", sysproBaseUrl: "http://localhost:8080" };
const base = { empresa, dtInicial: "2026-01-01", dtFinal: "2026-01-31" };
beforeEach(() => {
  invalidarCachesSyspro();
  for (const mock of Object.values(mocks)) mock.mockReset().mockResolvedValue([{ empresa_codigo: "1" }, { empresa_codigo: "2" }]);
});
describe("operações autorizadas", () => {
  it("reutiliza apenas títulos da empresa e separa categoria e credencial", async () => {
    const a = await obterTitulos({ ...base, categoria: "pagar" });
    expect(a.itens).toHaveLength(1);
    expect(a.ignoradosPorEmpresa).toBe(1);
    expect(await obterTitulos({ ...base, categoria: "pagar" })).toEqual(a);
    expect(mocks.pagar).toHaveBeenCalledOnce();
    await obterTitulos({ ...base, categoria: "receber" });
    expect(mocks.receber).toHaveBeenCalledOnce();
    await obterTitulos({ ...base, categoria: "pagar", empresa: { ...empresa, sysproToken: "novo" } });
    expect(mocks.pagar).toHaveBeenCalledTimes(2);
  });
  it("isola a consulta financeira entre empresas distintas no mesmo período", async () => {
    const primeira = await obterTitulos({ ...base, categoria: "pagar" });
    const segunda = await obterTitulos({
      ...base, categoria: "pagar",
      empresa: { ...empresa, id: "b", empresaCodigo: "02", razaoSocial: "B" },
    });
    expect(primeira.itens).toHaveLength(1);
    expect(segunda.itens).toHaveLength(1);
    expect(mocks.pagar).toHaveBeenCalledTimes(2);
    expect(primeira.itens[0].empresaCodigo).toBe("1");
    expect(segunda.itens[0].empresaCodigo).toBe("2");
  });
  it("normaliza títulos com vencimento antes de cachear", async () => {
    mocks.receber.mockResolvedValue([
      { empresa_codigo: "1", titulo_numero: "10", titulo_dt_vencimento: "2026-01-15", titulo_valor: 100, cliente_nome: "CLIENTE" },
    ]);
    const r = await obterTitulos({ ...base, categoria: "receber" });
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].vencimento).toBe("2026-01-15");
    expect(r.itens[0].situacao).not.toBe("pago");
  });
  it("aceita período financeiro acima de 366 dias sem relaxar a janela de Produção", async () => {
    const periodoLongo = { ...base, dtInicial: "2025-01-01", dtFinal: "2026-12-18" };
    const titulos = await obterTitulos({ ...periodoLongo, categoria: "receber" });
    expect(titulos.itens).toHaveLength(1);
    expect(mocks.receber).toHaveBeenCalled();
    // Producao permanece sujeita ao limite comercial de 366 dias.
    await expect(obterProducao(periodoLongo)).rejects.toMatchObject({ status: 400 });
    expect(mocks.producao).not.toHaveBeenCalled();
  });
  it("não consulta títulos com intervalo inválido, invertido ou data impossível", async () => {
    for (const datas of [
      { dtInicial: "2026-12-19", dtFinal: "2026-12-18" },
      { dtInicial: "2026-02-30", dtFinal: "2026-03-01" },
    ]) {
      await expect(obterTitulos({ ...base, ...datas, categoria: "pagar" })).rejects.toMatchObject({ status: 400 });
    }
    expect(mocks.pagar).not.toHaveBeenCalled();
  });
  it("reconsulta vencimento ao atravessar a meia-noite de São Paulo", async () => {
    mocks.receber.mockResolvedValue([
      { empresa_codigo: "1", titulo_numero: "VIRADA", titulo_valor: 100,
        titulo_dt_vencimento: "2026-12-18", cliente_nome: "A" },
    ]);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-19T02:59:00Z")); // 18/12 23:59
      const antes = await obterTitulos({ ...base, categoria: "receber" });
      expect(antes.itens[0].situacao).toBe("aberto");
      vi.setSystemTime(new Date("2026-12-19T03:01:00Z")); // 19/12 00:01
      const depois = await obterTitulos({ ...base, categoria: "receber" });
      expect(depois.itens[0].situacao).toBe("vencido");
      expect(mocks.receber).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it("não devolve produção de empresa divergente nem cacheia falha", async () => {
    mocks.producao.mockResolvedValueOnce([{ empresa_codigo: "2" }]);
    await expect(obterProducao(base)).rejects.toMatchObject({ status: 502 });
    expect((await obterProducao(base)).itens).toHaveLength(1);
    expect(mocks.producao).toHaveBeenCalledTimes(2);
  });
  it("invalida os dois domínios e conserva timestamp nos acertos", async () => {
    const a = await obterProducao(base);
    await obterTitulos({ ...base, categoria: "pagar" });
    expect((await obterProducao(base)).consultadoEm).toBe(a.consultadoEm);
    invalidarCachesSyspro();
    await obterProducao(base);
    await obterTitulos({ ...base, categoria: "pagar" });
    expect(mocks.producao).toHaveBeenCalledTimes(2);
    expect(mocks.pagar).toHaveBeenCalledTimes(2);
  });
  it("atualização forçada ignora resultado armazenado", async () => {
    await obterProducao(base);
    await obterProducao({ ...base, forcarAtualizacao: true });
    expect(mocks.producao).toHaveBeenCalledTimes(2);
  });
  it("normaliza datas na identidade sem expor token", () => {
    const emp = { ...empresa, sysproToken: "segredo-teste" };
    const a = chaveConsultaSyspro(emp, "01/01/2026", "31/01/2026");
    expect(a).toBe(chaveConsultaSyspro(emp, "2026-01-01", "2026-01-31"));
    expect(a).not.toContain("segredo-teste");
  });
});
