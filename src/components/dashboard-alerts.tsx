"use client";
import Link from "next/link";
import { BellRing, ChevronDown, CircleAlert, Info } from "lucide-react";
import type { Alerta360 } from "@/lib/visao-360-export";
export function DashboardAlerts({alertas,pendentes=0,indisponiveis=0}:{alertas:Alerta360[];pendentes?:number;indisponiveis?:number}) {
 const atencoes=alertas.filter(a=>a.nivel==="atencao").length;
 return <details className="group rounded-lg bg-card border border-linha">
  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3">
   <div className="flex min-w-0 items-center gap-3"><BellRing className="size-5 shrink-0 text-primary"/><div><h2 className="text-sm font-semibold">Central de atenção</h2><p className="text-xs text-muted-foreground" role="status">{atencoes} pontos de atenção · {alertas.length-atencoes} informativos{pendentes? ` · ${pendentes} domínios consultando`:""}{indisponiveis?` · ${indisponiveis} indisponíveis`:""}</p></div></div>
   <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"/>
  </summary>
  <div className="divide-y divide-linha border-t border-linha">
   {alertas.length? [...alertas].sort((a,b)=>Number(b.nivel==="atencao")-Number(a.nivel==="atencao")).map(a=>{const Icon=a.nivel==="atencao"?CircleAlert:Info;return <Link key={a.id} href={a.href} prefetch={false} className="flex min-h-11 items-start gap-2 p-3 hover:bg-muted/40"><Icon className={`size-4 shrink-0 ${a.nivel==="atencao"?"text-atencao":"text-primary"}`}/><div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{a.dominio}</p><p className="text-sm font-medium">{a.titulo}</p><p className="text-xs text-muted-foreground">{a.detalhe}</p></div><span className="text-xs text-primary">Ver análise</span></Link>}):<p className="p-3 text-sm text-muted-foreground">Nenhum sinal identificado nos dados disponíveis. Isso não confirma ausência de problemas.</p>}
  </div>
 </details>
}
