import { describe, expect, it, vi } from "vitest";
import { aguardarConsulta, invalidarConsulta } from "@/lib/consulta-compartilhada";
import { QueryClient } from "@tanstack/react-query";
import { chaveConsulta, reportQueryKeys, reportQueryPolicy } from "@/lib/query-key";

describe("consultas autenticadas",()=>{
  it("normaliza chaves sem colisão de delimitadores",()=>{
    expect(chaveConsulta({b:2,a:1})).toBe(chaveConsulta({a:1,b:2}));
    expect(chaveConsulta({a:"x&b=y"})).not.toBe(chaveConsulta({a:"x",b:"y"}));
  });
  it("deduplica consultas simultâneas e isola clientes",async()=>{
    const a=new QueryClient(), b=new QueryClient();
    try {
      const queryFn=vi.fn(async()=>42);
      const queryKey=reportQueryKeys.consulta("usuario-a","margens");
      await Promise.all([a.fetchQuery({queryKey,queryFn}),a.fetchQuery({queryKey,queryFn})]);
      expect(queryFn).toHaveBeenCalledTimes(1);
      expect(b.getQueryData(queryKey)).toBeUndefined();
      expect(a.getQueryData(["consulta","usuario-b","margens"])).toBeUndefined();
    } finally {a.clear();b.clear();}
  });
  it("cancela consulta em voo antes de limpar a sessão",async()=>{
    const client=new QueryClient();
    const queryKey=reportQueryKeys.consulta("a","margens");
    let resolver!: (n:number)=>void;
    const voo=client.fetchQuery({queryKey,queryFn:({signal})=>{void signal;return new Promise<number>(r=>{resolver=r;});}});
    const resultado=voo.catch(()=>undefined);
    await client.cancelQueries();
    client.clear();
    resolver(42);
    await resultado;
    expect(client.getQueryData(queryKey)).toBeUndefined();
  });
});

describe("contratos de chaves de relatórios",()=>{
  it("preserva identidade legada e distingue empresa e período",()=>{
    const periodo={inicial:"2026-12-01",final:"2026-12-17"};
    expect(reportQueryKeys.vendas("a",periodo)).toEqual(["vendas",JSON.stringify(["a",periodo.inicial,periodo.final])]);
    expect(reportQueryKeys.vendas("a",periodo)).not.toEqual(reportQueryKeys.vendas("b",periodo));
    expect(reportQueryKeys.vendas("b,a,a",periodo)).toEqual(reportQueryKeys.vendas("a,b",periodo));
    expect(reportQueryKeys.vendas("todas",periodo)).not.toEqual(reportQueryKeys.vendas("a,b",periodo));
    expect(reportQueryKeys.vendas("a",periodo)).not.toEqual(reportQueryKeys.vendas("a",{...periodo,final:"2026-12-18"}));
    expect(reportQueryKeys.consulta("a","margens")).not.toEqual(reportQueryKeys.consulta("b","margens"));
  });
  it("invalida somente a chave financeira ao mudar o dia civil, sem misturar categorias",()=>{
    const periodo={inicial:"2026-12-01",final:"2026-12-18"};
    const antes=reportQueryKeys.titulos("a",periodo,"receber","aberto","2026-12-18");
    const depois=reportQueryKeys.titulos("a",periodo,"receber","aberto","2026-12-19");
    expect(antes).not.toEqual(depois);
    expect(antes).not.toEqual(reportQueryKeys.titulos("a",periodo,"pagar","aberto","2026-12-18"));
    expect(reportQueryKeys.producao("a",periodo)).toEqual(["producao","a",periodo.inicial,periodo.final]);
  });
  it("preserva TTL e não introduz retries automáticos",()=>{
    expect(reportQueryPolicy()).toEqual({staleTime:300000,gcTime:300000,retry:false});
    expect(reportQueryPolicy(1000)).toEqual({staleTime:1000,gcTime:300000,retry:false});
  });
});

describe("isolamento de pedidos e cancelamento compartilhado", () => {
  it("distingue empresa, visão e período", () => {
    const periodo = { inicial: "2026-12-01", final: "2026-12-17" };
    const chave = reportQueryKeys.pedidos("a", "entregas", periodo);
    expect(chave).not.toEqual(reportQueryKeys.pedidos("b", "entregas", periodo));
    expect(chave).not.toEqual(reportQueryKeys.pedidos("a", "separacao", periodo));
    expect(chave).not.toEqual(reportQueryKeys.pedidos("a", "entregas", {...periodo, final: "2026-12-18"}));
  });
  it("cancelar uma espera não cancela outro consumidor", async () => {
    const controller = new AbortController();
    let resolver!: (value: number) => void;
    const compartilhada = new Promise<number>(resolve => { resolver = resolve; });
    const cancelada = aguardarConsulta(compartilhada, controller.signal);
    const outra = aguardarConsulta(compartilhada);
    const verificacao = expect(cancelada).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    resolver(42);
    await verificacao;
    await expect(outra).resolves.toBe(42);
  });
});

describe("invalidação por escopo", () => {
  it("não invalida chaves de outras empresas ou visões", async () => {
    const client = new QueryClient();
    try {
      const periodo = { inicial: "2026-12-01", final: "2026-12-17" };
      const alvo = reportQueryKeys.pedidos("a", "entregas", periodo);
      const outras = [reportQueryKeys.pedidos("b", "entregas", periodo), reportQueryKeys.pedidos("a", "separacao", periodo)];
      client.setQueryData(alvo, 1);
      outras.forEach(key => client.setQueryData(key, 2));
      await invalidarConsulta(client, alvo);
      expect(client.getQueryState(alvo)?.isInvalidated).toBe(true);
      outras.forEach(key => expect(client.getQueryState(key)?.isInvalidated).toBe(false));
    } finally { client.clear(); }
  });
  it("não invalida uma consulta cujo consumidor já foi cancelado", async () => {
    const client = new QueryClient();
    const controller = new AbortController();
    const key = reportQueryKeys.consulta("a", "vendas");
    try {
      client.setQueryData(key, 42);
      controller.abort();
      await expect(invalidarConsulta(client, key, controller.signal)).rejects.toMatchObject({name:"AbortError"});
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    } finally { client.clear(); }
  });
});

describe("bases de domínios compartilhadas com a Visão 360",()=>{
 it("usa somente empresa, período e filtros efetivos, não o alvo de cobertura ou a tela",()=>{
  const periodo={inicial:"2026-12-01",final:"2026-12-17"};
  const chave=reportQueryKeys.compras("a",periodo);
  expect(chave).toEqual(["compras","a","2026-12-01","2026-12-17"]);
  expect(chave).not.toEqual(reportQueryKeys.compras("b",periodo));
  expect(chave).not.toEqual(reportQueryKeys.compras("a",{...periodo,final:"2026-12-18"}));
  expect(reportQueryKeys.estoque("a",periodo,"REF")).not.toEqual(reportQueryKeys.estoque("a",periodo,"OUTRO"));
  expect(reportQueryKeys.titulos("a",periodo,"pagar","aberto")).not.toEqual(reportQueryKeys.titulos("a",periodo,"receber","aberto"));
  expect(reportQueryKeys.titulos("a",periodo,"pagar","aberto")).not.toEqual(reportQueryKeys.titulos("a",periodo,"pagar","pagos"));
 });
});
