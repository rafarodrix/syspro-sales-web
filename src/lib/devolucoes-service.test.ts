import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ estoque: vi.fn() }));
vi.mock("@/lib/estoque-service", () => ({ obterMovimentosEstoque: mocks.estoque }));
import { obterDevolucoesVenda, obterTotaisDevolucoesVenda } from "./devolucoes-service";
import { invalidarCachesSyspro } from "./syspro-cache-policy";
import type { MovimentoKardex } from "./kardex";

const empresa = { id: "e1", cnpj: "123", razaoSocial: "Empresa", empresaCodigo: "1", sysproBaseUrl: "http://localhost:8080", grupoEstoquePadrao: "GERAL" };
const opcoes = { empresa, dtInicial: "2026-10-01", dtFinal: "2026-11-01" };
function movimento(documento: string, dataMovimento: string, quantidadeMovimentada: number, valorTotal: number, extra: Partial<MovimentoKardex> = {}) {
  return { documento, dataMovimento, quantidadeMovimentada, valorTotal, produtoIdProduto: "P1", grupoDocumento: "EDV", grupoEstoque: "GERAL", ...extra } as MovimentoKardex;
}
beforeEach(() => {
  invalidarCachesSyspro();
  mocks.estoque.mockReset().mockImplementation(async ({dtInicial}) => dtInicial === "2026-10-01" ? [
    movimento("A", "2026-10-31", 5, 250),
    movimento("B", "2026-10-31", 2, 100, {grupoDocumento: "EDC"}),
    movimento("C", "2026-10-31", 1, 50, {grupoEstoque: "FISCAL"}),
  ] : [movimento("A", "2026-11-01", -2, -100)]);
});
describe("fonte compartilhada de devoluções de venda", () => {
  it("preserva estornos entre janelas e calcula total apenas no grupo configurado", async () => {
    const totais = await obterTotaisDevolucoesVenda(opcoes);
    expect(totais.get("P1")).toEqual({quantidadeDevolvida: 3, valorDevolvido: 150});
    expect(mocks.estoque).toHaveBeenCalledTimes(2);
    expect(mocks.estoque.mock.calls.map(([p]) => [p.dtInicial, p.dtFinal])).toEqual([["2026-10-01", "2026-10-31"], ["2026-11-01", "2026-11-01"]]);
  });
  it("reutiliza consultas e não compartilha empresa ou credencial", async () => {
    await obterDevolucoesVenda(opcoes);
    await obterDevolucoesVenda(opcoes);
    expect(mocks.estoque).toHaveBeenCalledTimes(2);
    await obterDevolucoesVenda({...opcoes, empresa: {...empresa, id: "e2"}});
    await obterDevolucoesVenda({...opcoes, empresa: {...empresa, sysproToken: "outro"}});
    expect(mocks.estoque).toHaveBeenCalledTimes(6);
  });
  it("propaga atualização forçada e invalidação central", async () => {
    await obterDevolucoesVenda(opcoes);
    await obterDevolucoesVenda({...opcoes, forcarAtualizacao: true});
    expect(mocks.estoque.mock.calls.slice(2).every(([p]) => p.forcarAtualizacao === true)).toBe(true);
    invalidarCachesSyspro();
    await obterDevolucoesVenda(opcoes);
    expect(mocks.estoque).toHaveBeenCalledTimes(6);
  });
  it("não converte indisponibilidade de uma janela em ausência de devoluções", async () => {
    mocks.estoque.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("ERP indisponível"));
    await expect(obterDevolucoesVenda(opcoes)).rejects.toThrow("ERP indisponível");
    expect((await obterDevolucoesVenda(opcoes)).length).toBe(3);
    expect(mocks.estoque).toHaveBeenCalledTimes(4);
  });
});
