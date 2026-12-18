"use client";

import { useState } from "react";
import { useLocalReportPreference } from "@/lib/use-local-report-preference";
import { chaveVisaoRelatorio,resolverVisaoSalva } from "@/lib/report-view-preference";
import { useReportContext } from "./report-context";

/** Navegação contextual é temporária. Só o seletor explícito salva o padrão. */
export function useReportViewPreference<T extends string>(campo:string,opcoes:readonly T[],padrao:T) {
  const contexto=useReportContext();
  const chave=contexto?chaveVisaoRelatorio(contexto.preferenceScope,campo):null;
  const [salva,salvar]=useLocalReportPreference(chave);
  const [temporaria,setTemporaria]=useState<{chave:string|null;valor:T}|null>(()=>contexto?.visaoPadraoNaEntrada?{chave,valor:padrao}:null);
  const visao=resolverVisaoSalva(temporaria && temporaria.chave===chave?temporaria.valor:salva,opcoes,padrao);
  const navegar=(valor:T)=>{if(opcoes.includes(valor))setTemporaria({chave,valor});};
  const escolher=(valor:T)=>{if(opcoes.includes(valor)){setTemporaria(null);salvar(valor);}};
  return [visao,navegar,escolher] as const;
}
