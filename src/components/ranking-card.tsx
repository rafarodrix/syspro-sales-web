"use client";

import Link from "next/link";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import { ChevronRight, Layers, Users, Tag } from "lucide-react";
import type { ItemRankeado } from "@/lib/vendas";
import { formatarMoeda, formatarPercentual } from "@/lib/formatters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function extrairIniciais(nome: string): string {
  if (!nome) return "??";
  const partes = nome.trim().split(" ").filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function RankingCard({
  titulo,
  descricao,
  itens,
  empresaId,
  periodo,
  drilldownParam,
}: {
  titulo: string;
  descricao: string;
  itens: ItemRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  drilldownParam?: "departamento" | "vendedor" | "formaPagamento" | "cidade";
}) {
  const principais = itens.slice(0, 5);
  const isVendedor = drilldownParam === "vendedor";
  const isDepto = drilldownParam === "departamento";

  return (
    <Card className="border-0 shadow-none min-w-0 flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isVendedor ? (
              <Users className="size-4 text-dominio-comercial" />
            ) : isDepto ? (
              <Layers className="size-4 text-dominio-comercial" />
            ) : (
              <Tag className="size-4 text-primary" />
            )}
            <CardTitle className="text-base font-bold text-foreground">
              {titulo}
            </CardTitle>
          </div>
          {drilldownParam && empresaId && (
            <Badge variant="secondary" className="text-[11px] font-semibold">
              Top 5
            </Badge>
          )}
        </div>
        <CardDescription className="text-xs">{descricao}</CardDescription>
      </CardHeader>
      <CardContent>
        {principais.length ? (
          <ol className="flex flex-col gap-3">
            {principais.map((item, index) => {
              const href =
                drilldownParam && empresaId
                  ? linkDetalheVendas(empresaId, periodo, drilldownParam, item.nome)
                  : undefined;

              const content = (
                <div className="flex flex-col gap-1.5 p-1.5 rounded-lg transition-all hover:bg-muted/40 group/item">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {isVendedor ? (
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground text-xs font-medium">
                          {extrairIniciais(item.nome)}
                        </span>
                      ) : (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[11px] font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                      )}
                      <span
                        className={`min-w-0 break-words font-medium ${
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
                      <span className="text-muted-foreground text-[11px]">
                        ({formatarPercentual(item.percentual, 1)})
                      </span>
                    </div>
                  </div>

                  {/* Barra Progressiva Bklit UI */}
                  {itens.every(registro => Number.isFinite(registro.percentual) && registro.percentual >= 0 && registro.percentual <= 100) && <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60" aria-hidden="true">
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
          <div className="py-8 text-center text-xs text-muted-foreground">
            Sem dados para o período.
          </div>
        )}
        {itens.length > 0 && <ChartDataTable titulo={titulo} colunas={["Categoria","Valor (R$)"]} linhas={itens.map((item,i)=>({id:String(i),cells:[item.nome,formatarMoeda(item.total)]}))}/>}
      </CardContent>
    </Card>
  );
}
