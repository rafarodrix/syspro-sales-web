"use client";

import { useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { DetailDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { METRICAS, type Observacao, type RastreabilidadeIndicador } from "@/lib/analytics-contract";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";

function exibir(observacao: Observacao, unidade: string) {
  if (observacao.status !== "observed") return "Indisponível";
  if (unidade.startsWith("BRL")) return formatarMoeda(observacao.value);
  if (unidade === "%") return formatarPercentual(observacao.value, 1);
  return formatarNumero(observacao.value, ["documentos","clientes"].includes(unidade) ? 0 : unidade === "produtos/documento" ? 1 : 2);
}

export function MetricTrace({ titulo, dados }: { titulo: string; dados: RastreabilidadeIndicador }) {
  const [aberto, setAberto] = useState(false);
  const metrica = METRICAS[dados.metricId];
  return <>
    <Button type="button" variant="ghost" size="icon-sm" className="size-11 shrink-0 sm:size-8 any-pointer-coarse:size-11" aria-label={`Como calculamos: ${titulo}`} aria-haspopup="dialog" onClick={evento=>{evento.currentTarget.focus({preventScroll:true});setAberto(true);}}>
      <Info className="size-4" aria-hidden />
    </Button>
    <DetailDialog largura="compacta" aberto={aberto} onOpenChange={setAberto} titulo={`Como calculamos: ${titulo}`} meta={dados.contexto.empresaNome}>
      <div className="space-y-4 p-4">
        <div><p className="text-xs text-muted-foreground">Valor observado</p><p className="num text-xl font-semibold">{exibir(dados.observation, metrica.unit)}</p></div>
        <dl className="space-y-3 text-sm">
          <div><dt className="font-medium">Período aplicado</dt><dd>{dados.contexto.periodo.inicial.split("-").reverse().join("/")} a {dados.contexto.periodo.final.split("-").reverse().join("/")}</dd></div>
          {dados.contexto.universo && <div><dt className="font-medium">Universo</dt><dd>{dados.contexto.universo}</dd></div>}
          <div><dt className="font-medium">Definição</dt><dd>{metrica.definition}</dd></div>
          <div><dt className="font-medium">Unidade e versão</dt><dd>{metrica.unit} · v{metrica.formulaVersion}</dd></div>
          <div><dt className="font-medium">Origem</dt><dd className="break-words">Syspro ERP · {metrica.source}</dd></div>
          <div><dt className="font-medium">Cobertura da fonte</dt><dd>Não confirmada integralmente pelo ERP.</dd></div>
          {["lucroBruto","margemBruta","coberturaCusto","margemAposEdv","impactoLucroEdv"].includes(dados.metricId) && <div><dt className="font-medium">Cobertura de custo</dt><dd>{exibir(dados.coberturaCusto,"%")}</dd></div>}
          {dados.bases.map(base=><div key={base.rotulo}><dt className="font-medium">{base.rotulo}</dt><dd className="num">{exibir(base.valor,base.unidade)}</dd></div>)}
        </dl>
        {dados.href && <Link href={dados.href} prefetch={false} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4" onClick={()=>setAberto(false)}>Conferir documentos de venda</Link>}
      </div>
    </DetailDialog>
  </>;
}
