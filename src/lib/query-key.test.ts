import { describe, expect, it, vi } from "vitest";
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
    expect(reportQueryKeys.vendas("a",periodo)).not.toEqual(reportQueryKeys.vendas("a",{...periodo,final:"2026-12-18"}));
    expect(reportQueryKeys.consulta("a","margens")).not.toEqual(reportQueryKeys.consulta("b","margens"));
  });
  it("preserva TTL e não introduz retries automáticos",()=>{
    expect(reportQueryPolicy()).toEqual({staleTime:300000,gcTime:300000,retry:false});
    expect(reportQueryPolicy(1000)).toEqual({staleTime:1000,gcTime:300000,retry:false});
  });
});
