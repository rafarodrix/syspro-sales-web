import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { buscarComprasApi, buscarPedidosApi, buscarTitulosApi, buscarEstoqueApi, buscarProducaoApi } from "./relatorios-client";
import { periodoPadraoTitulos } from "./periodo";
import { reportQueryKeys } from "./query-key";

const periodo = {inicial:"2026-12-01",final:"2026-12-17"};
const compras = {itens:[],resumo:{totalProdutos:0}};
const resposta = (dados:unknown,status=200) => new Response(JSON.stringify(dados),{status});
afterEach(()=>vi.unstubAllGlobals());

describe("bases operacionais compartilhadas",()=>{
  it("deduplica compras entre painel, relatório e detalhe; atualiza só recorte solicitado",async()=>{
    const fetcher=vi.fn(async()=>resposta(compras));
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient(), outraSessao=new QueryClient();
    try {
      const op={queryClient:client};
      await Promise.all([buscarComprasApi("a",periodo,op),buscarComprasApi("a",periodo,op)]);
      await buscarComprasApi("a",periodo,op);
      expect(fetcher).toHaveBeenCalledTimes(1);
      await buscarComprasApi("b",periodo,op);
      await buscarComprasApi("a",periodo,{queryClient:outraSessao});
      expect(fetcher).toHaveBeenCalledTimes(3);
      await buscarComprasApi("a",periodo,{...op,forcarAtualizacao:true});
      expect(fetcher).toHaveBeenCalledTimes(4);
      expect(client.getQueryData(reportQueryKeys.compras("b",periodo))).toBeDefined();
    }finally{client.clear();outraSessao.clear();}
  });
  it("não mistura as projeções de separação e entregas, mesmo período",async()=>{
    const fetcher=vi.fn(async(url:string)=>resposta({pedidos:[{numero:"1",entregador:url.endsWith("entregas")?"Entregador":null}]}));
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    try{
      const op={queryClient:client};
      const entregas=await buscarPedidosApi("a",periodo,"entregas",op);
      const separacao=await buscarPedidosApi("a",periodo,"separacao",op);
      expect(entregas[0].entregador).toBe("Entregador");
      expect(separacao[0].entregador).toBeNull();
      await buscarPedidosApi("a",periodo,"entregas",op);
      expect(fetcher).toHaveBeenCalledTimes(2);
      await buscarPedidosApi("a",periodo,"entregas",{...op,forcarAtualizacao:true});
      expect(client.getQueryState(reportQueryKeys.pedidos("a","separacao",periodo))?.isInvalidated).toBe(true);
    } finally{client.clear();}
  });
  it("preserva categoria, situação, período e empresa nos títulos; invalida projeções irmãs",async()=>{
    const fetcher=vi.fn(async(_url:string,init?:RequestInit)=>{
      const p=JSON.parse(String(init?.body));
      return resposta({empresaId:p.empresaId,categoria:p.categoria,modo:p.modo,periodo:{inicial:p.dtInicial,final:p.dtFinal},itens:[],resumo:{}});
    });
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    try {
      const op={queryClient:client};
      await buscarTitulosApi("a",periodo,"pagar","aberto",op);
      await buscarTitulosApi("a",periodo,"pagar","aberto",op);
      await buscarTitulosApi("a",periodo,"pagar","pagos",op);
      await buscarTitulosApi("a",periodo,"receber","aberto",op);
      expect(fetcher).toHaveBeenCalledTimes(3);
      await buscarTitulosApi("a",periodo,"pagar","aberto",{...op,forcarAtualizacao:true});
      expect(client.getQueryState(reportQueryKeys.titulos("a",periodo,"pagar","pagos"))?.isInvalidated).toBe(true);
      expect(client.getQueryState(reportQueryKeys.titulos("a",periodo,"receber","aberto"))?.isInvalidated).toBe(false);
    } finally{client.clear();}
  });
  it("isola código auxiliar e expira produção e estoque sem ampliar a validade",async()=>{
    const fetcher=vi.fn(async(url:string)=>url.endsWith("/estoque")?resposta({movimentos:[]}):resposta({empresaId:"a",periodo:{inicial:"2026-12-01",final:"2026-12-17"},resumo:{},itens:[]}));
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    const agora=vi.spyOn(Date,"now").mockReturnValue(100_000);
    try{
      const op={queryClient:client};
      await buscarEstoqueApi("a",periodo,"1",op);
      await buscarEstoqueApi("a",periodo,"1",op);
      await buscarEstoqueApi("a",periodo,"2",op);
      await buscarProducaoApi("a",periodo,op);
      expect(fetcher).toHaveBeenCalledTimes(3);
      agora.mockReturnValue(131_000);
      await buscarEstoqueApi("a",periodo,"1",op);
      await buscarProducaoApi("a",periodo,op);
      expect(fetcher).toHaveBeenCalledTimes(5);
    }finally{agora.mockRestore();client.clear();}
  });
  it("não grava erro, nem conserva dados privados após negativa de acesso",async()=>{
    const fetcher=vi.fn().mockResolvedValueOnce(resposta({itens:null})).mockResolvedValueOnce(resposta({error:"Sem acesso"},403)).mockResolvedValueOnce(resposta(compras));
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    try {
      await expect(buscarComprasApi("a",periodo,{queryClient:client})).rejects.toThrow("Resposta inválida");
      client.setQueryData(["outra-base"],[1]);
      await expect(buscarComprasApi("a",periodo,{queryClient:client})).rejects.toThrow("Sem acesso");
      expect(client.getQueryData(["outra-base"])).toBeUndefined();
      await expect(buscarComprasApi("a",periodo,{queryClient:client})).resolves.toEqual(compras);
    }finally{client.clear();}
  });
  it("identifica a janela padrão real em vez de usar um cache sem data",()=>{
    expect(periodoPadraoTitulos(new Date("2026-12-17T12:00:00Z"))).toEqual({inicial:"2026-06-17",final:"2027-06-17"});
  });
});
