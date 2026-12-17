import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ consultarDinamicaSyspro: vi.fn() }));

vi.mock("@/lib/syspro-api", () => ({
  consultarDinamicaSyspro: mocks.consultarDinamicaSyspro,
}));

import { aplicarMarcas, carregarMarcasPorProduto, chaveProdutoMarca } from "@/lib/marcas-produtos";

const base = { baseUrl: "http://marcas-teste.local", useIis: true, token: "t" };

beforeEach(() => {
  mocks.consultarDinamicaSyspro.mockReset().mockResolvedValue([]);
});

describe("marcas por produto (rota dinâmica)", () => {
  it("normaliza GUID com ou sem chaves", () => {
    expect(chaveProdutoMarca("{71efE31A-0000}")).toBe("71EFE31A-0000");
    expect(chaveProdutoMarca(" 71EFE31A-0000 ")).toBe("71EFE31A-0000");
    expect(chaveProdutoMarca(null)).toBe("");
  });

  it("lê PRODUTO.ID_MARCA → MARCA.DESCRICAO e devolve mapa normalizado", async () => {
    mocks.consultarDinamicaSyspro.mockResolvedValue([
      { id_produto: "{abc-1}", marca: " VALVOLINE " },
      { id_produto: "abc-2", marca: "" },
    ]);

    const marcas = await carregarMarcasPorProduto(base, "01", "2026-12-01", "2026-12-17");

    expect(mocks.consultarDinamicaSyspro).toHaveBeenCalledTimes(1);
    const sql = mocks.consultarDinamicaSyspro.mock.calls[0][1] as string;
    expect(sql).toContain("MARCA m on m.ID_MARCA = p.ID_MARCA");
    expect(sql).toContain("where pd.DT_VENDA between '2026-12-01' and '2026-12-17' and e.CD_EMPRESA = '01'");
    expect([...marcas.entries()]).toEqual([["ABC-1", "VALVOLINE"]]);
  });

  it("quebra o período em janelas de 30 dias", async () => {
    await carregarMarcasPorProduto(base, "01", "2026-01-01", "2026-02-10");
    expect(mocks.consultarDinamicaSyspro).toHaveBeenCalledTimes(2);
    const sqls = mocks.consultarDinamicaSyspro.mock.calls.map((c) => c[1] as string);
    expect(sqls[0]).toContain("'2026-01-01' and '2026-01-30'");
    expect(sqls[1]).toContain("'2026-01-31' and '2026-02-10'");
  });

  it("não sonda de novo por 10 min quando a rota dinâmica responde 404", async () => {
    const erro = Object.assign(new Error("not found"), { status: 404 });
    mocks.consultarDinamicaSyspro.mockRejectedValueOnce(erro);

    await expect(carregarMarcasPorProduto({ ...base, baseUrl: "http://sem-dinamica.local" }, "01", "2026-12-01", "2026-12-17"))
      .rejects.toThrow("not found");
    const marcas = await carregarMarcasPorProduto({ ...base, baseUrl: "http://sem-dinamica.local" }, "01", "2026-12-01", "2026-12-17");

    expect(marcas.size).toBe(0);
    expect(mocks.consultarDinamicaSyspro).toHaveBeenCalledTimes(1);
  });

  it("preenche somente vendas sem marca e preserva as demais", () => {
    const vendas = [
      { produto_id: "{ABC-1}", produto_marca: undefined },
      { produto_id: "{ABC-2}", produto_marca: "CASTROL" },
      { produto_id: "{ABC-3}" },
    ];
    const saida = aplicarMarcas(vendas, new Map([["ABC-1", "VALVOLINE"], ["ABC-2", "OUTRA"], ["ABC-3", "MOBIL"]]));

    expect(saida.map((v) => v.produto_marca)).toEqual(["VALVOLINE", "CASTROL", "MOBIL"]);
    expect(vendas[0].produto_marca).toBeUndefined();
  });

  it("devolve a mesma lista quando não há marcas", () => {
    const vendas = [{ produto_id: "{ABC-1}" }];
    expect(aplicarMarcas(vendas, new Map())).toEqual(vendas);
  });
});
