"use client";

import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { Input } from "@/components/ui/input";

interface DataFilterBarProps {
  busca: string;
  onBuscaChange: (valor: string) => void;
  placeholder: string;
  children?: React.ReactNode;
  onLimpar?: () => void;
  temFiltrosAtivos?: boolean;
}

/** Faixa compacta de busca e filtros, no padrão da consulta de Vendas. */
export function DataFilterBar({
  busca,
  onBuscaChange,
  placeholder,
  children,
  onLimpar,
  temFiltrosAtivos = false,
}: DataFilterBarProps) {
  return (
    <SearchToolbar rotulo="Busca e filtros dos resultados" filtros={<>
      <div className="relative min-w-0 flex-1 basis-32 sm:basis-56">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={busca}
          onChange={(evento) => onBuscaChange(evento.target.value)}
          className="min-h-11 pl-9 pr-12 text-base sm:min-h-9 sm:text-sm any-pointer-coarse:min-h-11 any-pointer-coarse:text-base [&::-webkit-search-cancel-button]:appearance-none"
          aria-label={placeholder}
          placeholder={placeholder.replace(/\.{3}$/,"")}
        />
        {busca && (
          <button
            type="button"
            onClick={() => onBuscaChange("")}
            className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:size-9 any-pointer-coarse:size-11"
            title="Limpar busca"
            aria-label="Limpar busca"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {children}
      {temFiltrosAtivos && onLimpar && (
        <Button type="button" variant="ghost" size="sm" className="min-h-11 min-w-11 text-sm text-muted-foreground hover:text-foreground sm:min-h-9 sm:min-w-9" onClick={onLimpar} aria-label="Limpar filtros" title="Limpar filtros">
          <X className="size-4 sm:hidden" aria-hidden /><span className="hidden sm:inline">Limpar</span>
        </Button>
      )}
    </>} />
  );
}
