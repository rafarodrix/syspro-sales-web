import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { RelatorioCompras } from "../src/lib/relatorio-compras";

const quantidade = 53;
const relatorio: RelatorioCompras = {
  itens: Array.from({ length: quantidade }, (_, i) => ({
    codigo: String(i + 1).padStart(4, "0"),
    produto: "Produto QA " + String(i + 1).padStart(3, "0"),
    produtoId: String(i + 1),
    unidade: "UN",
    curva: "A",
    quantidadeVendida: 10,
    quantidadeDevolvida: 0,
    quantidadeLiquidaReal: 10,
    demandaLiquida: 10,
    taxaDevolucao: 0,
    valorVendido: 100,
    valorDevolvido: 0,
    valorVendaLiquida: 100,
    taxaDevolucaoValor: 0,
    estoqueAtual: 5,
    mediaDiaria: 1,
    coberturaDias: 5,
    diasComEstoque: 10,
    diasEmRuptura: 0,
    semBaseEstoque: false,
    dataUltimoMovimento: null,
    custoAquisicaoMedio: 5,
    custoReposicaoMedio: 6,
    custoTotalMercadorias: 60,
    margemBrutaPercentual: 40,
    custoEstoqueAquisicao: 25,
    custoEstoqueReposicao: 30,
  })),
  resumo: {
    totalProdutos: quantidade,
    quantidadeVendida: quantidade * 10,
    quantidadeDevolvida: 0,
    quantidadeLiquidaReal: quantidade * 10,
    demandaLiquida: quantidade * 10,
    taxaDevolucao: 0,
    valorVendido: quantidade * 100,
    valorDevolvido: 0,
    valorVendaLiquida: quantidade * 100,
    taxaDevolucaoValor: 0,
    produtosSemSaldo: 0,
    produtosSemSaldoLocalizado: 0,
    custoTotalMercadorias: quantidade * 60,
    receitaLiquidaComCustoReposicao: quantidade * 100,
    produtosComCMV: quantidade,
    margemBruta: quantidade * 40,
    margemBrutaPercentual: 40,
    coberturaCusto: 100,
    custoEstoqueAquisicao: quantidade * 25,
    custoEstoqueReposicao: quantidade * 30,
    produtosValorizadosAquisicao: quantidade, produtosValorizadosReposicao: quantidade, produtosComSaldo: quantidade,
  },
};

test("Compras: mantém os resultados até consultar o período alterado", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const fixture = (operation: "create" | "delete") =>
    execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], {
      encoding: "utf8",
    }).trim();
  const empresaId = fixture("create");

  try {
    const consultas: unknown[] = [];
    await page.route("**/api/relatorios/compras", async (route) => {
      consultas.push(route.request().postDataJSON());
      await route.fulfill({ json: relatorio });
    });

    const parametros = new URLSearchParams({
      empresa: empresaId,
      periodoInicial: "2025-01-01",
      periodoFinal: "2025-01-31",
    });
    await page.goto("/relatorios/compras?" + parametros);

    const filtros = page.getByLabel("Buscar por descrição, código ou marca...");
    const consultar = page.getByRole("button", { name: "Consultar", exact: true });
    const tabela = page.getByRole("region", { name: "Produtos para análise de compra", exact: true });
    const paginacao = page.getByRole("navigation", { name: "Paginação de produtos" });
    const tamanho = paginacao.getByLabel("Registros por página");

    await expect(filtros).toHaveCount(0);
    await expect(tabela).toHaveCount(0);
    await consultar.click();
    await expect(filtros).toBeVisible();
    await expect(tabela.locator("tbody > tr")).toHaveCount(25);
    expect(consultas).toEqual([
      { empresaId, dtInicial: "2025-01-01", dtFinal: "2025-01-31", forcarAtualizacao: false },
    ]);

    await tamanho.selectOption("50");
    await expect(tabela.locator("tbody > tr")).toHaveCount(50);
    await expect(paginacao).toContainText("1–50 de 53 produtos");
    await expect(tabela.getByText("Produto QA 050", { exact: true })).toBeVisible();

    await page.getByLabel("Data final", { exact: true }).fill("2025-01-25");
    const pendencia = page.getByText(
      "O período foi alterado. Clique em Consultar para atualizar os resultados. Dados exibidos: 01/01/2025 a 31/01/2025.",
      { exact: true },
    );
    await expect(pendencia).toBeVisible();
    await expect(tabela.locator("tbody > tr")).toHaveCount(50);
    await expect(tabela.getByText("Produto QA 050", { exact: true })).toBeVisible();
    expect(consultas).toHaveLength(1);

    await consultar.click();
    await expect(pendencia).toHaveCount(0);
    await expect(tabela.locator("tbody > tr")).toHaveCount(50);
    expect(consultas).toHaveLength(2);
    expect(consultas[1]).toMatchObject({ dtInicial: "2025-01-01", dtFinal: "2025-01-25" });
  } finally {
    fixture("delete");
  }
});

test("Dashboard e Compras compartilham a base do período e só a atualização explícita força outra consulta",async({page},testInfo)=>{
  test.setTimeout(120_000);
  if(process.env.DATABASE_URL!=="file:./e2e.db")throw Error("Banco E2E isolado obrigatório");
  const fixture=(operation:string)=>execFileSync(process.execPath,["--import","tsx","scripts/e2e-empresa.ts",operation],{encoding:"utf8"}).trim();
  const empresaId=fixture("create-dashboard");
  try{
    await page.setViewportSize({width:1440,height:960});
    const consultas: {empresaId:string;dtInicial:string;dtFinal:string;forcarAtualizacao:boolean}[]=[];
    await page.route("**/api/relatorios/compras",route=>{
      consultas.push(route.request().postDataJSON());
      return route.fulfill({json:relatorio});
    });
    await page.route("**/api/vendas",route=>{
      const {dtInicial}=route.request().postDataJSON();
      const [ano,mes]=dtInicial.split("-");
      return route.fulfill({json:{vendas:[{empresa_codigo:"99998",empresa_id:empresaId,empresa_nome:"Fixture E2E Dashboard",nf_numero:"1",cliente_nome:"Cliente",cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:"1",produto_descricao:"Produto QA",produto_departamento:"Departamento",produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:60,vendedor_nome:"Vendedor",nf_dt_emissao:"01/"+mes+"/"+ano,nf_modelo:"55",nf_forma_pagto:"PIX"}]}});
    });
    await page.route(url=>url.pathname==="/api/pedidos"||url.pathname==="/api/financeiro/titulos",route=>route.fulfill({status:503,json:{error:"Domínio indisponível na fixture"}}));
    const inicio=performance.now();
    await page.goto("/dashboard?empresa="+encodeURIComponent(empresaId)+"&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    const carregar=page.getByRole("button",{name:"Carregar visão integrada",exact:true});
    await expect(carregar).toBeVisible();
    expect(consultas).toHaveLength(0);
    await carregar.click();
    const painel=page.getByRole("heading",{name:"Estoque e compras",exact:true}).locator("../..");
    await expect(painel.getByText("Estoque a custo de reposição",{exact:true})).toBeVisible();
    expect(consultas).toHaveLength(1);
    expect(consultas[0].forcarAtualizacao).toBe(false);
    const cargaInicialMs=Math.round(performance.now()-inicio);
    const navegacao=performance.now();
    await painel.getByRole("link",{name:"Ver relatório",exact:true}).click();
    await expect(page).toHaveURL(/\/relatorios\/compras/);
    const consultar=page.getByRole("button",{name:"Consultar",exact:true});
    await expect(consultar).toBeEnabled();
    await consultar.click();
    await expect(page.getByRole("region",{name:"Produtos para análise de compra",exact:true})).toBeVisible();
    expect(consultas).toHaveLength(1);
    await testInfo.attach("consultas-compartilhadas-compras",{body:JSON.stringify({cargaInicialMs,navegacaoCacheMs:Math.round(performance.now()-navegacao),requestsAbertura:1,requestsAdicionais:0}),contentType:"application/json"});
    await consultar.click();
    await expect.poll(()=>consultas.length).toBe(2);
    expect(consultas[1]).toMatchObject({empresaId,dtInicial:"2026-12-01",dtFinal:"2026-12-17",forcarAtualizacao:true});
  }finally{fixture("delete-dashboard");}
});
