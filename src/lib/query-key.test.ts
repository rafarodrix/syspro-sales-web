import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { chaveConsulta } from "@/lib/query-key";

describe("consultas autenticadas",()=>{
  it("normaliza chaves sem colisão de delimitadores",()=>{
    expect(chaveConsulta({b:2,a:1})).toBe(chaveConsulta({a:1,b:2}));
    expect(chaveConsulta({a:"x&b=y"})).not.toBe(chaveConsulta({a:"x",b:"y"}));
  });
  it("deduplica consultas simultâneas e isola clientes",async()=>{
    const a=new QueryClient(), b=new QueryClient();
    try {
      const queryFn=vi.fn(async()=>42);
      const queryKey=["consulta","usuario-a","margens"];
      await Promise.all([a.fetchQuery({queryKey,queryFn}),a.fetchQuery({queryKey,queryFn})]);
      expect(queryFn).toHaveBeenCalledTimes(1);
      expect(b.getQueryData(queryKey)).toBeUndefined();
      expect(a.getQueryData(["consulta","usuario-b","margens"])).toBeUndefined();
    } finally {a.clear();b.clear();}
  });
  it("cancela consulta em voo antes de limpar a sessão",async()=>{
    const client=new QueryClient();
    const queryKey=["consulta","a","margens"];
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
