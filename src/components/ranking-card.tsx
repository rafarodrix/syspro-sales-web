"use client";

import Link from "next/link";
import { FeedbackState } from "@/components/feedback-state";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { linkDetalheItensVendas } from "@/lib/drilldown-vendas";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import { ChevronRight } from "lucide-react";
import type { ItemRankeado } from "@/lib/vendas";
import { formatarMoeda, formatarPercentual } from "@/lib/formatters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function RankingCard({
  titulo,
  descricao,
  itens,
  empresaId,
  periodo,
  drilldownParam,
  detalharItens=false,
}: {
  titulo: string;
  descricao: string;
  itens: ItemRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  detalharItens?:boolean;
  drilldownParam?: "departamento" | "vendedor" | "formaPagamento" | "cidade";
}) {
  const principais = itens.slice(0, 5);
  const participacaoValida = itens.every(registro => Number.isFinite(registro.percentual) && registro.percentual >= 0 && registro.percentual <= 100);

  return (
    <Card className="border-0 shadow-none min-w-0 flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex items-baseline justify-between gap-2">
          <CardTitle role="heading" aria-level={2} className="text-base font-semibold text-foreground">{titulo}</CardTitle>
          {itens.length > principais.length && <span className="text-xs text-muted-foreground">Top {principais.length}</span>}
        </div>
        <CardDescription className="text-xs">{descricao}</CardDescription>
      </CardHeader>
      <CardContent>
        {principais.length ? (
          <ol className="flex flex-col gap-2">
            {principais.map((item, index) => {
              const href =
                drilldownParam && empresaId
                  ? (detalharItens?linkDetalheItensVendas(empresaId,periodo,drilldownParam,item.nome):linkDetalheVendas(empresaId, periodo, drilldownParam, item.nome))
                  : undefined;

              const content = (
                <div className="flex flex-col gap-1.5 p-1.5 rounded-md transition-colors hover:bg-muted/40 group/item">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                    <div className="flex flex-1 items-center gap-2 min-w-0">
                      <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                      <span
                        className={`min-w-0 [overflow-wrap:anywhere] font-medium ${
                          href
                            ? "text-foreground group-hover/item:text-primary transition-colors"
                            : "text-foreground"
                        }`}
                        title={item.nome}
                      >
                        {item.nome}
                      </span>
                      {href && (
                        <ChevronRight className="size-3 text-muted-foreground shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2 num text-[length:var(--texto-xs)]">
                      <span className="font-semibold text-foreground">
                        {formatarMoeda(item.total)}
                      </span>
                      <span className="text-muted-foreground text-[length:var(--texto-xs)]">
                        {formatarPercentual(item.percentual, 1)}
                      </span>
                    </div>
                  </div>

                  {/* Barra Progressiva Bklit UI */}
                  {participacaoValida && <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted/60" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-dominio-comercial"
                      style={{ width: `${Math.max(0, Math.min(item.percentual, 100))}%` }}
                    />
                  </div>}
                </div>
              );

              return (
                <li key={item.nome}>
                  {href ? (
                    <Link prefetch={false} href={href} className="block min-h-11 rounded-md focus-visible:outline-2 focus-visible:outline-primary">
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <FeedbackState variant="empty" title="Sem dados para o período"/>
        )}
        {itens.length > 0 && <ChartDataTable titulo={titulo} colunas={["Categoria","Valor (R$)","Participação"]} totalLinhas={itens.length} obterLinha={i=>{const item=itens[i];const href=empresaId&&drilldownParam?(detalharItens?linkDetalheItensVendas(empresaId,periodo,drilldownParam,item.nome):linkDetalheVendas(empresaId,periodo,drilldownParam,item.nome)):undefined;return {id:String(i),cells:[href?<Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">{item.nome}</Link>:item.nome,formatarMoeda(item.total),formatarPercentual(item.percentual,1)]};}}/>}
      </CardContent>
    </Card>
  );
}
