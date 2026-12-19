import { describe, expect, it } from "vitest";
import { adicionarDiasFinanceiros, diaCivilFinanceiro, faixasAging, normalizarTitulo, projetarSaldoVencimentos, resumirTitulos, rotuloTituloFinanceiro, totaisRecorteTitulos, tituloEmFaixaAging, tituloNoPrazo } from "@/lib/titulos";

const referencia = new Date("2026-10-21T12:00:00Z");

function bruto(campos: Record<string, unknown> = {}) {
  return {
    empresa_codigo: "01",
    empresa_razao: "EMPRESA TESTE",
    fornecedor_nome: "FORNECEDOR A",
    titulo_numero: "100",
    titulo_dt_emissao: "2026-09-01",
    titulo_dt_vencimento: "2026-10-01",
    titulo_dt_baixa: null,
    titulo_valor: 100,
    titulo_acrescimo: 0,
    titulo_desconto: 0,
    titulo_vlr_pago: null,
    titulo_forma_pagto: null,
    ...campos,
  };
}

describe("títulos financeiros", () => {
  it("normaliza os campos reais da rota titulo/pagar", () => {
    const titulo = normalizarTitulo(bruto(), referencia);
    expect(titulo.empresaCodigo).toBe("01");
    expect(titulo.participante).toBe("FORNECEDOR A");
    expect(titulo.numero).toBe("100");
    expect(titulo.emissao).toBe("2026-09-01");
    expect(titulo.vencimento).toBe("2026-10-01");
    expect(titulo.valor).toBe(100);
  });

  it("classifica em aberto, vencido e pago", () => {
    expect(normalizarTitulo(bruto({ titulo_dt_vencimento: "2026-10-30" }), referencia).situacao).toBe("aberto");
    const vencido = normalizarTitulo(bruto(), referencia);
    expect(vencido.situacao).toBe("vencido");
    expect(vencido.diasAtraso).toBe(20);
    const pago = normalizarTitulo(
      bruto({ titulo_dt_baixa: "2026-10-02", titulo_vlr_pago: 100 }),
      referencia,
    );
    expect(pago.situacao).toBe("baixado");
    expect(pago.saldo).toBe(0);
    expect(pago.diasAtraso).toBe(0);
  });

  it("calcula saldo com acréscimo e desconto", () => {
    const titulo = normalizarTitulo(
      bruto({ titulo_valor: 100, titulo_acrescimo: 10, titulo_desconto: 5, titulo_vlr_pago: 30 }),
      referencia,
    );
    expect(titulo.saldo).toBe(75);
  });

  it("preserva decimais vindos da API sem multiplicar por cem", () => {
    const titulo = normalizarTitulo(bruto({
      titulo_valor: "932.90", titulo_acrescimo: "10,50",
      titulo_desconto: "2.40", titulo_vlr_pago: "632.90",
    }), referencia);
    expect(titulo.valor).toBeCloseTo(932.9);
    expect(titulo.saldo).toBeCloseTo(308.1);
    expect(normalizarTitulo(bruto({titulo_valor:"1,234.56"}), referencia).valor).toBeCloseTo(1234.56);
    expect(normalizarTitulo(bruto({titulo_valor:"1.234,56"}), referencia).valor).toBeCloseTo(1234.56);
  });

  it("separa saldo sem vencimento do previsto a vencer", () => {
    const titulos = [
      normalizarTitulo(bruto({ titulo_dt_vencimento: null, titulo_valor: 70 }), referencia),
      normalizarTitulo(bruto({ titulo_dt_vencimento: "2026-10-30", titulo_valor: 30 }), referencia),
    ];
    const resumo = resumirTitulos(titulos);
    expect(resumo.emAberto).toBe(100);
    expect(resumo.aVencer).toBe(30);
    expect(resumo.semVencimento).toBe(70);
    expect(resumo.quantidadeSemVencimento).toBe(1);
  });

  it("mantém consistência dos saldos distribuídos entre aging e sem vencimento", () => {
    const titulos = [
      normalizarTitulo(bruto({titulo_valor:"120.50",titulo_dt_vencimento:null}), referencia),
      normalizarTitulo(bruto({titulo_valor:200,titulo_dt_vencimento:"2026-11-10"}), referencia),
      normalizarTitulo(bruto({titulo_valor:80,titulo_dt_vencimento:"2026-09-01",titulo_vlr_pago:30}), referencia),
      normalizarTitulo(bruto({titulo_valor:50,titulo_dt_baixa:"2026-10-15",titulo_vlr_pago:50}), referencia),
    ];
    const resumo = resumirTitulos(titulos);
    const aging = faixasAging(titulos);
    expect(resumo.emAberto).toBeCloseTo(370.5);
    expect(resumo.vencido + resumo.aVencer + resumo.semVencimento).toBeCloseTo(resumo.emAberto);
    expect(aging.reduce((total, faixa) => total + faixa.valor, 0)).toBeCloseTo(resumo.emAberto);
    expect(aging.find(faixa => faixa.rotulo === "Sem vencimento")?.valor).toBeCloseTo(120.5);
  });

  it("não conta como vencido um registro com saldo zero e sem baixa", () => {
    const titulo = normalizarTitulo(bruto({
      titulo_valor: 100, titulo_vlr_pago: 100,
      titulo_dt_vencimento: "2026-09-01", titulo_dt_baixa: null,
    }), referencia);
    expect(titulo.situacao).toBe("vencido"); // Sem evento de baixa não afirma quitação.
    expect(titulo.saldo).toBe(0);
    expect(resumirTitulos([titulo]).quantidadeVencidos).toBe(0);
    expect(faixasAging([titulo]).reduce((total, item) => total + item.quantidade, 0)).toBe(0);
  });

  it("não confunde valor total com pagamento na ausência de titulo_vlr_pago", () => {
    const titulo = normalizarTitulo(bruto({ titulo_valor: 100, titulo_vlr_pago: undefined, valor_total: 100 }), referencia);
    expect(titulo.valorPago).toBe(0);
    expect(titulo.saldo).toBe(100);
  });

  it("usa o dia civil de São Paulo ao classificar vencimento", () => {
    const noite = new Date("2026-12-19T00:30:00Z"); // 18/12 às 21h30 em São Paulo
    expect(diaCivilFinanceiro(noite)).toBe("2026-12-18");
    const titulo = normalizarTitulo(bruto({ titulo_dt_vencimento: "2026-12-18" }), noite);
    expect(titulo.situacao).toBe("aberto");
    expect(titulo.diasAtraso).toBe(0);
    const vencido = normalizarTitulo(bruto({ titulo_dt_vencimento: "2026-12-17" }), noite);
    expect(vencido.situacao).toBe("vencido");
    expect(vencido.diasAtraso).toBe(1);
  });

  it("mostra pagamento parcial sem afirmar quitação ou ocultar o vencimento", () => {
    const titulo = normalizarTitulo(bruto({
      titulo_valor: 100, titulo_vlr_pago: 30, titulo_dt_vencimento: "2026-10-01",
      titulo_dt_baixa: null,
    }), referencia);
    expect(titulo.saldo).toBe(70);
    expect(rotuloTituloFinanceiro(titulo, "2026-10-21")).toBe("Parcial informado · Vencido (20d)");
    const baixado = normalizarTitulo(bruto({
      titulo_dt_baixa: "2026-10-02", titulo_vlr_pago: 30,
    }), referencia);
    expect(rotuloTituloFinanceiro(baixado)).toBe("Baixa registrada");
  });

  it("usa a mesma classificação entre aging, filtro e total projetado", () => {
    const hoje = "2026-12-18";
    const referencia = new Date("2026-12-18T12:00:00Z");
    const itens = [
      normalizarTitulo(bruto({titulo_numero:"A",titulo_dt_vencimento:"2026-12-17",titulo_valor:100}),referencia),
      normalizarTitulo(bruto({titulo_numero:"B",titulo_dt_vencimento:"2026-12-18",titulo_valor:150,titulo_vlr_pago:50}),referencia),
      normalizarTitulo(bruto({titulo_numero:"C",titulo_dt_vencimento:"2026-12-24",titulo_valor:200}),referencia),
      normalizarTitulo(bruto({titulo_numero:"D",titulo_dt_vencimento:"2026-12-25",titulo_valor:300}),referencia),
      normalizarTitulo(bruto({titulo_numero:"E",titulo_dt_vencimento:null,titulo_valor:40}),referencia),
      normalizarTitulo(bruto({titulo_numero:"F",titulo_dt_vencimento:"2026-12-20",titulo_valor:50,titulo_vlr_pago:50}),referencia),
      normalizarTitulo(bruto({titulo_numero:"G",titulo_dt_vencimento:"2026-12-19",titulo_valor:75,titulo_dt_baixa:"2026-12-18",titulo_vlr_pago:75}),referencia),
    ];
    expect(adicionarDiasFinanceiros(hoje,6)).toBe("2026-12-24");
    expect(projetarSaldoVencimentos(itens,hoje,7)).toEqual({valor:300,quantidade:2});
    expect(projetarSaldoVencimentos(itens,hoje,30)).toEqual({valor:600,quantidade:3});
    const filtrados = itens.filter(item => tituloNoPrazo(item,"7dias",hoje));
    expect(filtrados.map(item => item.numero)).toEqual(["B","C"]);
    expect(filtrados.reduce((s,item)=>s+item.saldo,0)).toBe(300);
    const aging = faixasAging(itens);
    for (const faixa of aging) {
      const recorte = itens.filter(item => tituloEmFaixaAging(item,faixa.rotulo));
      expect(recorte.reduce((s,item)=>s+item.saldo,0)).toBe(faixa.valor);
      expect(recorte.length).toBe(faixa.quantidade);
    }
    expect(itens.filter(item => tituloNoPrazo(item,"parcial",hoje)).map(item=>item.numero)).toEqual(["B"]);
    expect(itens.filter(item => tituloNoPrazo(item,"saldo-zero",hoje)).map(item=>item.numero)).toEqual(["F"]);
  });

  it("resumo filtrado distingue baixas de saldos abertos sem deduplicar documentos", () => {
    const itens = [
      normalizarTitulo(bruto({ titulo_numero: "X", titulo_valor: 100, titulo_vlr_pago: 40, titulo_dt_baixa: null }), referencia),
      normalizarTitulo(bruto({ titulo_numero: "X", titulo_valor: 60, titulo_vlr_pago: 60, titulo_dt_baixa: "2026-10-10" }), referencia),
    ];
    const totais = totaisRecorteTitulos(itens);
    expect(totais).toEqual({ valor: 160, baixado: 100, saldo: 60 });
    expect(totaisRecorteTitulos(itens.filter(item => item.situacao === "baixado"))).toEqual({ valor: 60, baixado: 60, saldo: 0 });
    expect(totaisRecorteTitulos([])).toEqual({ valor: 0, baixado: 0, saldo: 0 });
  });

  it("não mistura vencimentos sem data e saldos zerados no aging", () => {
    const hoje = "2026-12-18";
    const ref = new Date("2026-12-18T12:00:00Z");
    const semData = normalizarTitulo(bruto({titulo_dt_vencimento:null,titulo_valor:90}),ref);
    const semSaldo = normalizarTitulo(bruto({titulo_valor:40,titulo_vlr_pago:40}),ref);
    expect(tituloNoPrazo(semData,"sem-data",hoje)).toBe(true);
    expect(tituloEmFaixaAging(semData,"Sem vencimento")).toBe(true);
    expect(tituloNoPrazo(semSaldo,"vencidos",hoje)).toBe(false);
    expect(tituloEmFaixaAging(semSaldo,"0 a 30 dias")).toBe(false);
  });

  it("não interpreta datas impossíveis como vencimentos reais", () => {
    const inexistente = normalizarTitulo(bruto({titulo_dt_vencimento:"2026-02-30"}), referencia);
    expect(inexistente.vencimento).toBeNull();
    expect(resumirTitulos([inexistente]).semVencimento).toBe(100);
    const invalidaBr = normalizarTitulo(bruto({titulo_dt_baixa:"31/11/2026",titulo_dt_vencimento:"2026-11-30"}), referencia);
    expect(invalidaBr.baixa).toBeNull();
    expect(invalidaBr.situacao).toBe("aberto");
  });

  it("aceita nome de participante de contas a receber", () => {
    const titulo = normalizarTitulo(bruto({ fornecedor_nome: undefined, cliente_nome: "CLIENTE B" }), referencia);
    expect(titulo.participante).toBe("CLIENTE B");
  });

  it("resume valores em aberto, vencidos e a vencer", () => {
    const titulos = [
      normalizarTitulo(bruto({ titulo_valor: 100 }), referencia), // vencido
      normalizarTitulo(bruto({ titulo_valor: 200, titulo_dt_vencimento: "2026-11-10" }), referencia), // a vencer
      normalizarTitulo(bruto({ titulo_valor: 50, titulo_dt_baixa: "2026-10-02", titulo_vlr_pago: 50 }), referencia), // pago
    ];
    const resumo = resumirTitulos(titulos);
    expect(resumo.quantidade).toBe(3);
    expect(resumo.valorTotal).toBe(350);
    expect(resumo.valorPago).toBe(50);
    expect(resumo.emAberto).toBe(300);
    expect(resumo.vencido).toBe(100);
    expect(resumo.aVencer).toBe(200);
    expect(resumo.quantidadeVencidos).toBe(1);
    expect(resumo.atrasoMedioDias).toBe(20);
    expect(resumo.proximoVencimento).toBe("2026-11-10");
  });

  it("não elimina saldo em aberto quando há baixa parcial do mesmo documento", () => {
    const referenciaDez = new Date("2026-12-18T12:00:00Z");
    const baixado = normalizarTitulo(bruto({
      titulo_numero: "045427", titulo_valor: 932.9, titulo_vlr_pago: 632.9,
      titulo_dt_baixa: "2026-12-17", titulo_dt_vencimento: "2026-12-09",
    }), referenciaDez);
    const pendente = normalizarTitulo(bruto({
      titulo_numero: "045427", titulo_valor: 300, titulo_vlr_pago: 0,
      titulo_dt_vencimento: "2026-12-09",
    }), referenciaDez);
    const resumo = resumirTitulos([baixado, pendente]);
    expect(baixado.situacao).toBe("baixado");
    expect(pendente.situacao).toBe("vencido");
    expect(resumo.emAberto).toBe(300);
    expect(resumo.valorPago).toBe(632.9);
  });

  it("soma os eventos de baixa sem deduzir quitação do documento", () => {
    const primeiro = normalizarTitulo(bruto({ titulo_numero: "045078", titulo_valor: 2772.49, titulo_vlr_pago: 700, titulo_dt_baixa: "2026-12-01" }), referencia);
    const segundo = normalizarTitulo(bruto({ titulo_numero: "045078", titulo_valor: 2072.49, titulo_vlr_pago: 1100, titulo_dt_baixa: "2026-12-08" }), referencia);
    const resumo = resumirTitulos([primeiro, segundo]);
    expect(resumo.quantidade).toBe(2);
    expect(resumo.valorPago).toBe(1800);
    expect(resumo.valorTotal).toBeCloseTo(4844.98);
    expect(resumo.emAberto).toBe(0); // a amostra não contém o saldo; não prova quitação
  });
});
