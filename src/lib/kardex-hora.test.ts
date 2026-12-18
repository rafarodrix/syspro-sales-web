import { describe, expect, it } from "vitest";
import { chaveHora, ordenarMovimentosPorHora, planejarJanelasHorasKardex } from "@/lib/kardex-hora";
import type { MovimentoKardex } from "@/lib/kardex";

function movimento(parcial: Partial<MovimentoKardex> & { dataMovimento: string; saldo: number }): MovimentoKardex {
  return {
    empresaCodigo: "01",
    empresaNome: "EMPRESA",
    participante: "CLIENTE",
    produtoIdProduto: "{ID-1}",
    produtoCodigoAuxiliar: "62853G",
    produtoDescricao: "PRODUTO",
    valorTotal: 0,
    quantidadeAnterior: parcial.saldo + 2,
    quantidadeMovimentada: -2,
    documento: "112519",
    grupoDocumento: "EVP",
    descricaoGrupoDocumento: "EMISSAO DE VENDA DE PRODUTOS PDV",
    operacaoSyspro: "E",
    modeloDocumento: "65",
    direcao: { tipo: "saida" } as never,
    classificacao: { categoria: "venda", rotulo: "Venda PDV", direcao: "saida" },
    ...parcial,
  } as MovimentoKardex;
}

describe("ordem cronológica do Kardex por hora", () => {
  it("monta a chave de conciliação normalizando id, data, documento e quantidades", () => {
    expect(chaveHora({ produtoIdProduto: "{abc}", dataMovimento: "2026-11-18T00:00:00", documento: " 42 ", quantidadeMovimentada: -2, saldo: 6 }))
      .toBe("{ABC}|2026-11-18|42|-2.0000|6.0000");
  });

  it("coloca a venda da manhã antes da entrada do mesmo dia", () => {
    // Cenário real (produto 62853G): a rota devolve a ENTRADA das 11:48 antes da
    // SAÍDA das 09:29; sem hora, o último saldo virava 4 em vez de 6.
    const venda = movimento({ dataMovimento: "2026-11-18", saldo: 4, quantidadeAnterior: 6, quantidadeMovimentada: -2, documento: "633551" });
    const entrada = movimento({ dataMovimento: "2026-11-18", saldo: 6, quantidadeAnterior: 4, quantidadeMovimentada: 2, documento: "62611" });
    const horas = new Map<string, string>([
      [chaveHora(venda), "09:29:00"],
      [chaveHora(entrada), "11:48:00"],
    ]);
    const ordenados = ordenarMovimentosPorHora([entrada, venda], horas);
    expect(ordenados.map((m) => m.documento)).toEqual(["633551", "62611"]);
    expect(ordenados.at(-1)?.saldo).toBe(6);
    expect(ordenados.at(-1)?.horaMovimento).toBe("11:48:00");
  });

  it("sem hora disponível mantém a ordem recebida", () => {
    const a = movimento({ dataMovimento: "2026-11-18", saldo: 4 });
    const b = movimento({ dataMovimento: "2026-11-18", saldo: 6 });
    expect(ordenarMovimentosPorHora([b, a], new Map()).map((m) => m.saldo)).toEqual([6, 4]);
  });

  it("ordena por data antes de hora", () => {
    const antes = movimento({ dataMovimento: "2026-11-17", saldo: 8, documento: "1" });
    const depois = movimento({ dataMovimento: "2026-11-18", saldo: 6, documento: "2" });
    const horas = new Map<string, string>([
      [chaveHora(antes), "23:59:00"],
      [chaveHora(depois), "00:01:00"],
    ]);
    expect(ordenarMovimentosPorHora([depois, antes], horas).map((m) => m.documento)).toEqual(["1", "2"]);
  });
});

describe("planejamento de horários do Kardex", () => {
  it("não consulta janelas vazias e pula lacunas históricas", () => {
    expect(planejarJanelasHorasKardex([])).toEqual([]);
    expect(planejarJanelasHorasKardex([
      { dataMovimento: "2026-11-29" }, { dataMovimento: "01/01/2020" },
      { dataMovimento: "2026-11-16" }, { dataMovimento: "2026-11-16T12:00:00" },
      { dataMovimento: "2026-11-30" }, { dataMovimento: "2026-02-30" },
      { dataMovimento: "2026-12-01" },
    ])).toEqual([
      { inicial: "2020-01-01", final: "2020-01-01" },
      { inicial: "2026-11-16", final: "2026-11-30" },
      { inicial: "2026-12-01", final: "2026-12-01" },
    ]);
  });
  it("concilia data brasileira com a data ISO do Syspro", () => {
    expect(chaveHora(movimento({ dataMovimento: "18/11/2026", saldo: 4 })))
      .toBe(chaveHora(movimento({ dataMovimento: "2026-11-18", saldo: 4 })));
  });
});
