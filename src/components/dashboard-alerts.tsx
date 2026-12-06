"use client";

import Link from "next/link";
import { useState } from "react";
import { ResumoGestaoOportunidades } from "@/components/oportunidades-resumo";
import { EditorAcompanhamento, useAcompanhamento, type EscopoAcompanhamento } from "@/components/oportunidades-acompanhamento";
import { formatarMoeda } from "@/lib/formatters";
import {
  ArrowLeftRight,
  BellRing,
  ChevronDown,
  CircleAlert,
  Info,
  Sparkles,
} from "lucide-react";
import { ordenarAlertas360, type Alerta360 } from "@/lib/visao-360-export";

export function DashboardAlerts({
  alertas,
  pendentes = 0,
  indisponiveis = 0,
  escopo,
}: {
  alertas: Alerta360[];
  pendentes?: number;
  indisponiveis?: number;
  escopo?: EscopoAcompanhamento;
}) {
  const acompanhamento = useAcompanhamento(escopo);
  const ordenados = ordenarAlertas360(alertas);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const visiveis = mostrarTodos ? ordenados : ordenados.slice(0, 5);
  const altos = ordenados.filter((item) => item.prioridade === "alta").length;
  const riscos = ordenados.filter((item) => item.natureza === "risco").length;
  const oportunidades = ordenados.filter(
    (item) => item.natureza === "oportunidade",
  ).length;
  const atencoes = ordenados.filter((item) => item.nivel === "atencao").length;

  return (
    <details className="group rounded-lg border border-linha bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <BellRing className="size-5 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold">Central de oportunidades</h2>
            <p className="text-xs text-muted-foreground" role="status">
              {altos
                ? `${altos} alta prioridade`
                : `${atencoes} pontos de atenção`}
              {riscos ? ` · ${riscos} riscos` : ""}
              {oportunidades ? ` · ${oportunidades} oportunidades` : ""}
              {pendentes ? ` · ${pendentes} domínios consultando` : ""}
              {indisponiveis ? ` · ${indisponiveis} indisponíveis` : ""}
              {alertas.length > visiveis.length
                ? ` · Top 5 de ${alertas.length}`
                : ""}
            </p>
          </div>
        </div>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
      </summary>

      <div className="divide-y divide-linha border-t border-linha">
        {acompanhamento.erro && <p className="p-3 text-xs text-muted-foreground" role="status">{acompanhamento.erro} <button type="button" className="min-h-11 text-primary" onClick={acompanhamento.recarregar}>Tentar novamente</button></p>}
        {escopo && acompanhamento.pronto && <ResumoGestaoOportunidades registros={acompanhamento.registros} alertas={alertas} escopo={escopo}/>}
        {visiveis.length ? (
          visiveis.map((alerta) => {
            const Icon =
              alerta.natureza === "risco"
                ? CircleAlert
                : alerta.natureza === "oportunidade"
                  ? Sparkles
                  : alerta.natureza === "mudanca"
                    ? ArrowLeftRight
                    : alerta.nivel === "atencao"
                      ? CircleAlert
                      : Info;

            return (
              <div key={alerta.id} className="flex min-h-11 items-start gap-2 p-3">
                <Icon
                  className={
                    alerta.natureza === "risco"
                      ? "size-4 shrink-0 text-negativo"
                      : alerta.natureza === "oportunidade"
                        ? "size-4 shrink-0 text-positivo"
                        : alerta.natureza === "mudanca"
                          ? "size-4 shrink-0 text-atencao"
                          : alerta.nivel === "atencao"
                            ? "size-4 shrink-0 text-atencao"
                            : "size-4 shrink-0 text-primary"
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                    <p className="text-xs text-muted-foreground">
                      {alerta.dominio}
                    </p>
                    {alerta.prioridade ? (
                      <span
                        className={
                          alerta.prioridade === "alta"
                            ? "rounded border border-linha px-1 py-0.5 text-xs font-medium uppercase text-negativo"
                            : alerta.prioridade === "media"
                              ? "rounded border border-linha px-1 py-0.5 text-xs font-medium uppercase text-atencao"
                              : "rounded border border-linha px-1 py-0.5 text-xs font-medium uppercase text-muted-foreground"
                        }
                      >
                        {alerta.prioridade}
                      </span>
                    ) : null}
                    {alerta.natureza ? (
                      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {alerta.natureza}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium">{alerta.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {alerta.detalhe}
                  </p>
                  {typeof alerta.impacto === "number" && Number.isFinite(alerta.impacto) && <p className="num text-xs font-medium">{alerta.tipoImpacto === "capital" ? "Capital conhecido nos itens" : alerta.tipoImpacto === "vencido" ? "Valor vencido no recorte" : alerta.tipoImpacto === "receita-historica" ? "Receita histórica" : alerta.tipoImpacto === "prejuizo" ? "Prejuízo bruto coberto" : alerta.tipoImpacto === "variacao-receita" ? "Variação de receita" : "Impacto observado"}: {formatarMoeda(alerta.impacto)}</p>}
                  {alerta.evidencias?.length ? <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-primary">Ver evidências ({alerta.evidencias.length} de {alerta.totalEvidencias ?? alerta.evidencias.length})</summary><ul className="space-y-2 border-l border-linha pl-3">{alerta.evidencias.map((e,i)=><li key={i} className="text-xs"><span className="font-medium">{e.rotulo}</span>{e.referencia ? ` · ${e.referencia}` : ""}<p className="text-muted-foreground">{e.detalhe}</p>{typeof e.valor === "number" && Number.isFinite(e.valor) && <p className="num">{formatarMoeda(e.valor)}</p>}</li>)}</ul></details> : null}
                  {alerta.acao && <p className="mt-1 text-xs text-muted-foreground">Ação sugerida: {alerta.acao}</p>}
                  {escopo && acompanhamento.pronto && <EditorAcompanhamento key={JSON.stringify([escopo,alerta.id,acompanhamento.registros.find(r=>r.sinal===alerta.id)?.versao??0])} sinal={alerta.id} escopo={escopo} registro={acompanhamento.registros.find(r=>r.sinal===alerta.id)} publicar={acompanhamento.publicar} recarregar={acompanhamento.recarregar}/>}
                </div>
                <Link href={alerta.href} prefetch={false} className="shrink-0 text-xs text-primary hover:underline">Ver análise</Link>
              </div>
            );
          })
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            Nenhum sinal identificado nos dados disponíveis. Isso não confirma
            ausência de problemas.
          </p>
        )}
        {ordenados.length > 5 && <button type="button" className="min-h-11 w-full px-3 text-sm font-medium text-primary" aria-expanded={mostrarTodos} onClick={()=>setMostrarTodos(v=>!v)}>{mostrarTodos ? "Mostrar principais" : `Ver todos os ${ordenados.length} sinais`}</button>}
      </div>
    </details>
  );
}
