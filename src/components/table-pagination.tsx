"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarNumero } from "@/lib/formatters";

export interface TablePaginationProps {
  paginaAtual: number;
  totalItens: number;
  itensPorPagina: number;
  onPaginaChange: (pagina: number) => void;
  onItensPorPaginaChange: (itensPorPagina: number) => void;
  labelItens?: string;
  opcoesItensPorPagina?: number[];
  className?: string;
}

export function TablePagination({
  paginaAtual,
  totalItens,
  itensPorPagina,
  onPaginaChange,
  onItensPorPaginaChange,
  labelItens = "registros",
  opcoesItensPorPagina = [15, 25, 50, 100],
  className = "",
}: TablePaginationProps) {
  const totalPaginas = Math.max(1, Math.ceil(totalItens / itensPorPagina));

  if (totalItens <= 0) return null;


  return (
    <div
      role="navigation"
      aria-label={`Paginação de ${labelItens}`}
      className={`no-print flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-linha pt-2 text-xs text-muted-foreground ${className}`}
    >
      {/* Controles de Itens por Página & Total */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Por página</span>
        <select
          value={itensPorPagina}
          onChange={(e) => {
            onItensPorPaginaChange(Number(e.target.value));
            onPaginaChange(1);
          }}
          aria-label="Registros por página"
          className="min-h-11 sm:min-h-8 rounded-md border border-border bg-background px-2 font-medium text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer text-xs"
        >
          {opcoesItensPorPagina.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
        <span aria-live="polite">
          <strong className="text-foreground num">{formatarNumero((paginaAtual - 1) * itensPorPagina + 1, 0)}–{formatarNumero(Math.min(paginaAtual * itensPorPagina, totalItens), 0)}</strong> de {formatarNumero(totalItens, 0)} {labelItens}
        </span>
      </div>

      {/* Navegação de Páginas */}
      {totalPaginas > 1 ? <div className="flex min-w-0 flex-wrap items-center gap-1 sm:ml-auto">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPaginaChange(1)}
          disabled={paginaAtual <= 1}
          title="Primeira página"
          aria-label="Primeira página"
          className="size-11 sm:size-8"
        >
          <ChevronsLeft className="size-3.5" />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPaginaChange(Math.max(1, paginaAtual - 1))}
          disabled={paginaAtual <= 1}
          title="Página anterior"
          aria-label="Página anterior"
          className="size-11 sm:size-8"
        >
          <ChevronLeft className="size-3.5" />
        </Button>

        <span className="px-2 num font-medium text-foreground text-xs select-none">
          Página {paginaAtual} de {totalPaginas}
        </span>

        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPaginaChange(Math.min(totalPaginas, paginaAtual + 1))}
          disabled={paginaAtual >= totalPaginas}
          title="Próxima página"
          aria-label="Próxima página"
          className="size-11 sm:size-8"
        >
          <ChevronRight className="size-3.5" />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPaginaChange(totalPaginas)}
          disabled={paginaAtual >= totalPaginas}
          title="Última página"
          aria-label="Última página"
          className="size-11 sm:size-8"
        >
          <ChevronsRight className="size-3.5" />
        </Button>
      </div> : null}
    </div>
  );
}
