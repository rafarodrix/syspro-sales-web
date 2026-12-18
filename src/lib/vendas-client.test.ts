import {afterEach,describe,it,expect,vi} from "vitest";
import {QueryClient} from "@tanstack/react-query";
import {buscarVendasApi} from "./vendas-client";

afterEach(()=>vi.unstubAllGlobals());
describe("reaproveitamento de vendas entre visões",()=>{
  const periodo={inicial:"2026-12-01",final:"2026-12-17"};
  it("um fetch por recorte, mesmo com múltiplas visões e ordem diferente das empresas",async()=>{
    const fetcher=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{
      expect(JSON.parse(String(init?.body)).somenteDados).toBe(true);
      return new Response(JSON.stringify({vendas:[]}),{status:200});
    });
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    const outro=new QueryClient();
    try {
      await Promise.all([buscarVendasApi("a,b",periodo,{queryClient:client}),buscarVendasApi("b,a",periodo,{queryClient:client})]);
      await buscarVendasApi("a,b",periodo,{queryClient:client});
      expect(fetcher).toHaveBeenCalledTimes(1);
      await buscarVendasApi("a,b",{...periodo,final:"2026-12-18"},{queryClient:client});
      expect(fetcher).toHaveBeenCalledTimes(2);
      await buscarVendasApi("a,b",periodo,{queryClient:outro});
      expect(fetcher).toHaveBeenCalledTimes(3);
      await buscarVendasApi("b,a",periodo,{queryClient:client,forcarAtualizacao:true});
      expect(fetcher).toHaveBeenCalledTimes(4);
      await buscarVendasApi("a,b",periodo,{queryClient:client});
      expect(fetcher).toHaveBeenCalledTimes(4);
    } finally {client.clear();outro.clear();}
  });
  it("não trata erro HTTP como conjunto vazio reutilizável",async()=>{
    const fetcher=vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({error:"Sem acesso"}),{status:403}))
      .mockResolvedValueOnce(new Response(JSON.stringify({vendas:[]}),{status:200}));
    vi.stubGlobal("fetch",fetcher);
    const client=new QueryClient();
    try{
      client.setQueryData(["outra-consulta"],42);
      await expect(buscarVendasApi("a",periodo,{queryClient:client})).rejects.toThrow("Sem acesso");
      expect(client.getQueryData(["outra-consulta"])).toBeUndefined();
      await expect(buscarVendasApi("a",periodo,{queryClient:client})).resolves.toEqual([]);
      expect(fetcher).toHaveBeenCalledTimes(2);
    }finally{client.clear();}
  });
});
