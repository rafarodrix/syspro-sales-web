"use client";

import { useState } from "react";
import { usePresentationPreference } from "@/hooks/use-presentation-preference";
import { reportPresentationKey } from "@/lib/presentation-preferences";
import { chaveVisaoRelatorio,resolverVisaoSalva } from "@/lib/report-view-preference";
import { useReportContext } from "./report-context";

/** Navegação contextual é temporária. Só o seletor explícito salva o padrão. */
export function useReportViewPreference<T extends string>(campo:string,opcoes:readonly T[],padrao:T) {
  const contexto=useReportContext();
  const chave=contexto?chaveVisaoRelatorio(contexto.preferenceScope,campo):null;
  const serverKey = contexto?.userId ? reportPresentationKey(contexto.preferenceScope, contexto.userId, campo) : null;
  const [salva,salvar,pronto]=usePresentationPreference(contexto?.userId, serverKey, chave);
  const [temporaria,setTemporaria]=useState<{chave:string|null;valor:T}|null>(()=>contexto?.visaoPadraoNaEntrada?{chave,valor:padrao}:null);
  const visao=resolverVisaoSalva(temporaria && temporaria.chave===chave?temporaria.valor:salva,opcoes,padrao);
  const navegar=(valor:T)=>{if(opcoes.includes(valor))setTemporaria({chave,valor});};
  const escolher=(valor:T)=>{if(opcoes.includes(valor)){setTemporaria(null);salvar(valor);}};
  return [visao,navegar,escolher,pronto] as const;
}
