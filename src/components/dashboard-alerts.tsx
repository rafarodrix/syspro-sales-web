"use client";
import Link from "next/link";
import { ArrowRight, CircleAlert } from "lucide-react";
import { ordenarAlertas360, type Alerta360 } from "@/lib/visao-360-export";

/** Dashboard é resumo: acompanhamento e histórico pertencem à rota /oportunidades. */
export function DashboardAlerts({alertas,href,pendentes=0,indisponiveis=0}:{alertas:Alerta360[];href:string;pendentes?:number;indisponiveis?:number}){
 const ordenados=ordenarAlertas360(alertas);
 const altos=ordenados.filter(a=>a.prioridade==="alta").length;
 return <section aria-label="Central de oportunidades" className="min-w-0 space-y-2 border-y border-linha py-3">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><h2 className="titulo-secao">Central de oportunidades</h2><p role="status" className="text-xs text-muted-foreground">{ordenados.length} sinais observados · {altos} alta prioridade{pendentes?" · "+pendentes+" domínios consultando":""}{indisponiveis?" · "+indisponiveis+" indisponíveis":""}</p></div>
   <Link href={href} prefetch={false} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline">Ver oportunidades <ArrowRight className="size-4" aria-hidden/></Link>
  </div>
  {ordenados.length?<ul className="divide-y divide-linha">{ordenados.slice(0,3).map(a=><li key={a.id} className="flex items-start gap-2 py-2"><CircleAlert className={a.prioridade==="alta"?"size-4 shrink-0 text-negativo":"size-4 shrink-0 text-muted-foreground"} aria-hidden/><div className="min-w-0 flex-1"><p className="text-sm font-medium">{a.titulo}</p><p className="text-xs text-muted-foreground">{a.dominio} · Prioridade {a.prioridade==="media"?"média":a.prioridade}</p></div></li>)}</ul>:<p className="text-xs text-muted-foreground">Nenhum sinal nos dados disponíveis; isso não confirma ausência de problemas.</p>}
 </section>;
}
