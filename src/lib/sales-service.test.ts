import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consultarVendas: vi.fn(),
  consultarDinamicaSyspro: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/syspro-api", () => ({
  consultarVendas: mocks.consultarVendas,
  consultarDinamicaSyspro: mocks.consultarDinamicaSyspro,
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

import {
  obterVendas,
  limparCacheVendas,
  periodoConsultaValido,
  SalesIntegrationError,
  SalesQueryError,
  type EmpresaInfo,
} from "@/lib/sales-service";

import { cifrarTokenSyspro } from "@/lib/credencial-syspro";

const CHAVE_TESTE = "a".repeat(64);
const empresaA: EmpresaInfo = {
  id: "a",
  cnpj: "00000000000100",
  razaoSocial: "Empresa A",
  empresaCodigo: "1",
  sysproBaseUrl: "http://localhost:8080",
  sysproUseIis: true,
};
const empresaB: EmpresaInfo = {
  id: "b",
  cnpj: "00000000000200",
  razaoSocial: "Empresa B",
  empresaCodigo: "2",
  sysproBaseUrl: "http://localhost:8080",
};

let sequencia = 0;
function parametros(extra: Partial<Parameters<typeof obterVendas>[0]> = {}) {
  sequencia += 1;
  return {
    actorId: `usuario-${sequencia}`,
    empresasLiberadas: [empresaA, empresaB],
    empresaSelecionadaId: "a",
    dtInicial: `2026-01-${String(sequencia).padStart(2, "0")}`,
    dtFinal: `2026-02-${String(sequencia).padStart(2, "0")}`,
    enforceRateLimit: false,
    ...extra,
  };
}

beforeEach(() => {
  vi.stubEnv("SYSPRO_CREDENTIAL_KEY", CHAVE_TESTE);
  limparCacheVendas();
  mocks.consultarVendas.mockReset();
  mocks.consultarDinamicaSyspro.mockReset().mockResolvedValue([]);
  mocks.checkRateLimit.mockReset().mockReturnValue({ success: true });
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("serviço de vendas", () => {
  it("consulta, filtra pela empresa e acrescenta metadados", async () => {
    mocks.consultarVendas.mockResolvedValue([
      { empresa_codigo: "1", nf_numero: "1" },
      { empresa_codigo: "2", nf_numero: "2" },
    ]);
    const signal = new AbortController().signal;

    const vendas = await obterVendas(parametros({ signal }));

    expect(mocks.consultarVendas).toHaveBeenCalledWith(
      { baseUrl: empresaA.sysproBaseUrl, useIis: true, token: null },
      expect.objectContaining({ dtInicial: expect.stringMatching(/^\d{2}\/01\/2026$/), dtFinal: expect.stringMatching(/^\d{2}\/02\/2026$/) }),
      expect.any(AbortSignal),
    );
    expect(vendas).toEqual([
      expect.objectContaining({ empresa_codigo: "1", empresa_id: "a", empresa_nome: "Empresa A", empresa_cnpj: empresaA.cnpj }),
    ]);
  });

  it("rejeita consolidação com filial sem servidor configurado", async () => {
    mocks.consultarVendas.mockResolvedValue([]);
    const semUrl = { ...empresaB, id: "sem-url", sysproBaseUrl: null };
    await expect(obterVendas(parametros({ empresasLiberadas: [semUrl], empresaSelecionadaId: "todas" }))).rejects.toBeInstanceOf(SalesIntegrationError);
    expect(mocks.consultarVendas).not.toHaveBeenCalled();
  });

  it("cancelar um consumidor preserva a consulta compartilhada e o cache", async () => {
    let resolver!: (dados: unknown[]) => void;
    mocks.consultarVendas.mockReturnValue(new Promise(resolve => { resolver = resolve; }));
    const base = parametros({dtInicial:"2025-07-01",dtFinal:"2025-07-31"});
    const controller = new AbortController();
    const primeiro = obterVendas({...base, signal:controller.signal});
    const segundo = obterVendas({...base, signal:new AbortController().signal});
    const rejeicao = expect(primeiro).rejects.toMatchObject({name:"AbortError"});
    controller.abort();
    await rejeicao;
    await vi.waitFor(() => expect(mocks.consultarVendas).toHaveBeenCalledTimes(1));
    resolver([{empresa_codigo:"1",nf_numero:"compartilhada"}]);
    const dados = await segundo;
    expect(await obterVendas(base)).toEqual(dados);
    expect(mocks.consultarVendas).toHaveBeenCalledTimes(1);
  });

  it("cancela o transporte quando todos os consumidores desistem", async () => {
    let origem!: AbortSignal;
    mocks.consultarVendas.mockImplementation((_config, _periodo, signal: AbortSignal) => {
      origem = signal;
      return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
    });
    const controller = new AbortController();
    const consulta = obterVendas(parametros({ signal: controller.signal }));
    const rejeicao = expect(consulta).rejects.toMatchObject({ name: "AbortError" });
    await vi.waitFor(() => expect(origem).toBeDefined());
    controller.abort();
    await rejeicao;
    await vi.waitFor(() => expect(origem.aborted).toBe(true));
  });

  it("invalidação impede resultado antigo e novo preenchimento do cache", async () => {
    let resolver!: (dados: unknown[]) => void;
    mocks.consultarVendas.mockReturnValueOnce(new Promise(resolve => { resolver = resolve; })).mockResolvedValueOnce([{empresa_codigo:"1",nf_numero:"novo"}]);
    const base = parametros({dtInicial:"2025-08-01",dtFinal:"2025-08-31"});
    const antiga = obterVendas(base);
    const rejeicao = expect(antiga).rejects.toBeInstanceOf(SalesIntegrationError);
    await vi.waitFor(() => expect(mocks.consultarVendas).toHaveBeenCalledTimes(1));
    limparCacheVendas();
    resolver([{empresa_codigo:"1",nf_numero:"antigo"}]);
    await rejeicao;
    expect((await obterVendas(base))[0].nf_numero).toBe("novo");
    expect(mocks.consultarVendas).toHaveBeenCalledTimes(2);
  });

  it("consulta somente a seleção customizada autorizada", async () => {
    mocks.consultarVendas
      .mockResolvedValueOnce([{ empresa_codigo: "1" }])
      .mockResolvedValueOnce([{ empresa_codigo: "2" }]);

    const vendas = await obterVendas(parametros({ empresaSelecionadaId: " a, b " }));

    expect(mocks.consultarVendas).toHaveBeenCalledTimes(2);
    expect(vendas).toHaveLength(2);
  });

  it("consulta uma vez o mesmo servidor e mantém o filtro de cada filial", async () => {
    const b = { ...empresaB, sysproUseIis: true };
    mocks.consultarVendas.mockResolvedValue([
      { empresa_codigo: "1" }, { empresa_codigo: "2" }, { empresa_codigo: "99" },
    ]);
    const dados = await obterVendas(parametros({ empresasLiberadas: [empresaA, b], empresaSelecionadaId: "todas" }));
    expect(mocks.consultarVendas).toHaveBeenCalledTimes(1);
    expect(dados.map(venda => venda.empresa_id)).toEqual(["a", "b"]);
    expect(dados.map(venda => venda.empresa_codigo)).toEqual(["1", "2"]);
  });

  it("não compartilha consultas com tokens diferentes", async () => {
    const a = { ...empresaA, tokenCifrado: cifrarTokenSyspro("token-a", empresaA.id, CHAVE_TESTE) };
    const b = { ...empresaB, sysproUseIis: true, tokenCifrado: cifrarTokenSyspro("token-b", empresaB.id, CHAVE_TESTE) };
    mocks.consultarVendas.mockResolvedValue([{ empresa_codigo: "1" }, { empresa_codigo: "2" }]);
    await obterVendas(parametros({ empresasLiberadas: [a, b], empresaSelecionadaId: "todas" }));
    expect(mocks.consultarVendas).toHaveBeenCalledTimes(2);
    expect(mocks.consultarVendas.mock.calls.map(([config]) => config.token).sort()).toEqual(["token-a", "token-b"]);
  });

  it.each([
    { tokenCifrado: cifrarTokenSyspro("credencial-nova", empresaA.id, CHAVE_TESTE) },
    { sysproBaseUrl: "http://localhost:8081" },
    { sysproUseIis: false },
    { empresaCodigo: "2" },
  ])("não reutiliza cache após mudança da identidade da empresa: %j", async (mudanca) => {
    mocks.consultarVendas
      .mockResolvedValueOnce([{ empresa_codigo: "1", nf_numero: "antiga" }])
      .mockResolvedValueOnce([{ empresa_codigo: "1", nf_numero: "nova" }, { empresa_codigo: "2", nf_numero: "nova" }]);
    const base = parametros({ dtInicial: "2025-01-01", dtFinal: "2025-01-31" });
    await obterVendas(base);
    const resultado = await obterVendas({ ...base, empresasLiberadas: [{ ...empresaA, ...mudanca }] });
    expect(resultado.map(v => v.nf_numero)).toEqual(["nova"]);
    expect(mocks.consultarVendas).toHaveBeenCalledTimes(2);
  });

  it("usa cache e permite forçar atualização", async () => {
    mocks.consultarVendas
      .mockResolvedValueOnce([{ empresa_codigo: "1", nf_numero: "cache-1" }])
      .mockResolvedValueOnce([{ empresa_codigo: "1", nf_numero: "cache-2" }]);
    const base = parametros({ dtInicial: "2025-04-01", dtFinal: "2025-04-30" });

    const primeira = await obterVendas(base);
    const segunda = await obterVendas(base);
    const atualizada = await obterVendas({ ...base, forcarAtualizacao: true });

    expect(mocks.consultarVendas).toHaveBeenCalledTimes(2);
    expect(segunda).toEqual(primeira);
    expect(atualizada[0].nf_numero).toBe("cache-2");
  });

  it("reaproveita uma consulta idêntica ainda em andamento", async () => {
    let resolver!: (valor: { empresa_codigo: string; nf_numero: string }[]) => void;
    mocks.consultarVendas.mockReturnValue(new Promise((resolve) => {
      resolver = resolve;
    }));
    const base = parametros({ dtInicial: "2025-05-01", dtFinal: "2025-05-31" });

    const primeira = obterVendas(base);
    const segunda = obterVendas(base);
    await vi.waitFor(() => expect(mocks.consultarVendas).toHaveBeenCalledTimes(1));
    resolver([{ empresa_codigo: "1", nf_numero: "compartilhada" }]);

    await expect(Promise.all([primeira, segunda])).resolves.toEqual([
      [expect.objectContaining({ nf_numero: "compartilhada" })],
      [expect.objectContaining({ nf_numero: "compartilhada" })],
    ]);
  });

  it("aplica rate limit por usuário quando habilitado", async () => {
    mocks.checkRateLimit.mockReturnValue({ success: false });

    await expect(obterVendas(parametros({ enforceRateLimit: true }))).rejects.toEqual(
      expect.objectContaining({ name: "SalesQueryError", status: 429 }),
    );
    expect(mocks.checkRateLimit).toHaveBeenCalledWith(expect.stringMatching(/^vendas:usuario-/), 45, 60_000);
  });

  it("converte falha da integração sem devolver consolidação parcial", async () => {
    mocks.consultarVendas.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const erro = await obterVendas(parametros()).catch((error) => error);

    expect(erro).toBeInstanceOf(SalesIntegrationError);
    expect(erro.message).toContain("totais incompletos");
  });

  it("rejeita período e empresa não autorizada com erro de consulta", async () => {
    await expect(obterVendas(parametros({ dtInicial: "2026-02-01", dtFinal: "2026-01-01" })))
      .rejects.toBeInstanceOf(SalesQueryError);
    await expect(obterVendas(parametros({ empresaSelecionadaId: "x" })))
      .rejects.toMatchObject({ status: 400 });
  });
});

describe("validação de período de vendas", () => {
  it.each([
    ["01/01/2026", "31/12/2026", true],
    ["2024-02-29", "2024-02-29", true],
    ["31/02/2026", "01/03/2026", false],
    ["2026/01/01", "2026-01-02", false],
    ["2026-01-02", "2026-01-01", false],
    ["2025-01-01", "2026-01-03", false],
  ])("valida %s até %s", (inicial, final, esperado) => {
    expect(periodoConsultaValido(inicial, final)).toBe(esperado);
  });
});
