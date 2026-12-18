"use client";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarVendasApi } from "@/lib/vendas-client";
import { reportQueryKeys } from "@/lib/query-key";
import type { VendaProduto } from "@/lib/syspro-api";
import type { Periodo } from "@/lib/periodo";

type Resultado = { vendas: VendaProduto[]; erro?: string; consultadoEm?: string };
const vazio: Resultado = { vendas: [] };
/** A página recebe o recorte autorizado; somente o QueryClient decide se há fetch. */
export function useVendasInicial(empresaId: string, periodo: Periodo, habilitado = true) {
  const client = useQueryClient();
  const { inicial, final } = periodo;
  const chave = JSON.stringify(reportQueryKeys.vendas(empresaId,periodo));
  const [resultado,setResultado] = useState<{chave:string;dados:Resultado}|null>(null);
  useEffect(()=>{
    if (!empresaId || !habilitado) return;
    const controller = new AbortController();
    const recorte = { inicial, final };
    void buscarVendasApi(empresaId,recorte,{queryClient:client,signal:controller.signal})
      .then(vendas=>{
        if(controller.signal.aborted)return;
        const data=client.getQueryState(reportQueryKeys.vendas(empresaId,recorte))?.dataUpdatedAt;
        setResultado({chave,dados:{vendas,consultadoEm:data?new Date(data).toISOString():undefined}});
      })
      .catch(erro=>{
        if(!controller.signal.aborted)setResultado({chave,dados:{vendas:[],erro:erro instanceof Error?erro.message:"Não foi possível carregar os dados de vendas."}});
      });
    return ()=>controller.abort();
  },[client,empresaId,inicial,final,habilitado,chave]);
  const pronto=resultado !== null && resultado.chave===chave;
  return { ...(pronto&&resultado?resultado.dados:vazio), carregando:Boolean(habilitado&&empresaId&&!pronto) };
}
