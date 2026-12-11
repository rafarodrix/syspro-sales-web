"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarNumero } from "@/lib/formatters";

import { calcularPaginacao, OPCOES_PAGINACAO } from "@/lib/pagination";

export interface TablePaginationProps {
  paginaAtual: number;
  totalItens: number;
  itensPorPagina: number;
  onPaginaChange: (pagina: number) => void;
  onItensPorPaginaChange: (itensPorPagina: number) => void;
  labelItens?: string;
  opcoesItensPorPagina?: number[];
  className?: string;
  disabled?: boolean;
}

export function TablePagination({
  paginaAtual,
  totalItens,
  itensPorPagina,
  onPaginaChange,
  onItensPorPaginaChange,
  labelItens = "registros",
  opcoesItensPorPagina = [...OPCOES_PAGINACAO],
  className = "",
  disabled = false,
}: TablePaginationProps) {
  const { pagina, totalPaginas, tamanho, inicio, fim } = calcularPaginacao(totalItens, paginaAtual, itensPorPagina);

  if (totalItens <= 0) return null;
  const opcoes = [...new Set([...opcoesItensPorPagina.filter(opcao => Number.isSafeInteger(opcao) && opcao > 0), tamanho])].sort((a, b) => a - b);


  return (
    <div
      role="navigation"
      aria-label={`Paginação de ${labelItens}`}
      className={`no-print flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1 text-xs text-muted-foreground ${className}`}
    >
      {/* Controles de Itens por Página & Total */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Por página</span>
        <select
          disabled={disabled}
          value={tamanho}
          onChange={(e) => {
            const valor = Number(e.target.value);
            if (opcoes.includes(valor) && valor !== tamanho) {
              onItensPorPaginaChange(valor);
              onPaginaChange(1);
            }
          }}
          aria-label="Registros por página"
          className="min-h-11 sm:min-h-8 rounded-md border border-border bg-background px-2 font-medium text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer text-base md:text-xs"
        >
          {opcoes.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
        <span aria-live="polite">
          <strong className="text-foreground num">{formatarNumero(inicio + 1, 0)}–{formatarNumero(fim, 0)}</strong> de {formatarNumero(totalItens, 0)} {labelItens}
        </span>
      </div>

      {/* Navegação de Páginas */}
      {totalPaginas > 1 ? <div className="flex w-full min-w-0 items-center justify-center gap-1 sm:ml-auto sm:w-auto sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onPaginaChange(1)}
          disabled={disabled || pagina <= 1}
          title="Primeira página"
          aria-label="Primeira página"
          className="hidden size-11 sm:inline-flex sm:size-8"
        >
          <ChevronsLeft className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onPaginaChange(Math.max(1, pagina - 1))}
          disabled={disabled || pagina <= 1}
          title="Página anterior"
          aria-label="Página anterior"
          className="size-11 sm:size-8"
        >
          <ChevronLeft className="size-3.5" aria-hidden />
        </Button>

        <span aria-live="polite" aria-atomic="true" aria-label={`Página ${pagina} de ${totalPaginas}`} className="px-2 num font-medium text-foreground text-xs select-none">
          {formatarNumero(pagina, 0)} / {formatarNumero(totalPaginas, 0)}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onPaginaChange(Math.min(totalPaginas, pagina + 1))}
          disabled={disabled || pagina >= totalPaginas}
          title="Próxima página"
          aria-label="Próxima página"
          className="size-11 sm:size-8"
        >
          <ChevronRight className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onPaginaChange(totalPaginas)}
          disabled={disabled || pagina >= totalPaginas}
          title="Última página"
          aria-label="Última página"
          className="hidden size-11 sm:inline-flex sm:size-8"
        >
          <ChevronsRight className="size-3.5" aria-hidden />
        </Button>
      </div> : null}
    </div>
  );
}
