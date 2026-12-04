"use client";

import { Download, FileText, Printer, ChevronDown, Table } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ExportExtra {
  id: string;
  titulo: string;
  descricao: string;
  /** Ícone lucide (já renderizado com o tamanho do menu). */
  icone?: React.ElementType;
  onSelect: () => void;
  disabled?: boolean;
}

export interface ExportDropdownProps {
  /**
   * Saídas específicas da tela (ex.: "Itens por cliente", "Cadastro de
   * clientes"). Ficam dentro do menu para não poluir a barra com botões.
   */
  extras?: ExportExtra[];
  onExportarPdf?: () => void;
  onExportarCsv?: () => void;
  onImprimir?: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export function ExportDropdown({
  extras = [],
  onExportarPdf,
  onExportarCsv,
  onImprimir = () => window.print(),
  loading = false,
  disabled = false,
  label = "Exportar",
}: ExportDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || loading}
          className="min-h-11 gap-1.5 text-xs font-medium sm:min-h-9"
        >
          <Download className="size-3.5 text-primary" />
          <span>{label}</span>
          <ChevronDown className="size-3 text-muted-foreground opacity-70 ml-0.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 max-w-[calc(100vw_-_2rem)]">

        {extras.map((extra) => {
          const Icone = extra.icone ?? Table;
          return (
            <DropdownMenuItem
              key={extra.id}
              onSelect={extra.onSelect}
              disabled={extra.disabled}
              className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
            >
              <Icone className="size-3.5" />
              <div className="flex flex-col text-left min-w-0">
                <span className="font-medium leading-snug">{extra.titulo}</span>
                <span className="text-[11px] text-muted-foreground">{extra.descricao}</span>
              </div>
            </DropdownMenuItem>
          );
        })}

        {extras.length > 0 && (onExportarPdf || onExportarCsv || onImprimir) ? (
          <DropdownMenuSeparator className="my-1 border-border/50" />
        ) : null}

        {onExportarPdf && (
          <DropdownMenuItem
            onSelect={onExportarPdf}
            className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
          >
            <FileText className="size-3.5" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-medium leading-snug">PDF</span>
              
            </div>
          </DropdownMenuItem>
        )}

        {onExportarCsv && (
          <DropdownMenuItem
            onSelect={onExportarCsv}
            className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
          >
            <Table className="size-3.5" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-medium leading-snug">CSV</span>
              
            </div>
          </DropdownMenuItem>
        )}

        {onImprimir && (
          <>
            {(onExportarPdf || onExportarCsv) && <DropdownMenuSeparator />}
            <DropdownMenuItem
              onSelect={onImprimir}
              className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
            >
              <Printer className="size-3.5" />
              <div className="flex flex-col text-left min-w-0">
                <span className="font-medium leading-snug">Imprimir</span>
                
              </div>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
