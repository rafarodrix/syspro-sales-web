"use client";

import { Fragment } from "react";
import { ArrowDown, ArrowUp, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";

export function TableControls({ pronto, density, columns, visibleIds, onDensity, onVisibility, onMove, onReset }: {
  pronto: boolean;
  density: ConfiguracaoTabela["density"];
  columns: readonly { id: string; label: string }[];
  visibleIds: readonly string[];
  onDensity: (value: ConfiguracaoTabela["density"]) => void;
  onVisibility: (id: string, visible: boolean) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onReset: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9 text-xs" aria-label="Preferências da tabela" disabled={!pronto}>
          <Settings2 className="size-3.5" aria-hidden /> Visualização
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw_-_2rem)]">
        <DropdownMenuLabel>Densidade</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={density} onValueChange={value => { if (value === "compacta" || value === "confortavel") onDensity(value); }}>
          <DropdownMenuRadioItem value="compacta" onSelect={event => event.preventDefault()}>Compacta</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="confortavel" onSelect={event => event.preventDefault()}>Confortável</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Colunas · {visibleIds.length} de {columns.length}</DropdownMenuLabel>
        {columns.map(column => {
          const checked = visibleIds.includes(column.id);
          return <DropdownMenuCheckboxItem key={column.id} checked={checked} disabled={checked && visibleIds.length === 1}
            onSelect={event => event.preventDefault()} onCheckedChange={value => onVisibility(column.id, value === true)}>
            {column.label}
          </DropdownMenuCheckboxItem>;
        })}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Ordem das colunas</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[min(60dvh,24rem)] max-w-[calc(100vw_-_2rem)] overflow-y-auto">
            {columns.map((column, index) => (
              <Fragment key={column.id}>
                <DropdownMenuItem disabled={index === 0} onSelect={event => { event.preventDefault(); onMove(column.id, -1); }}>
                  <ArrowUp aria-hidden /> Antecipar {column.label}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={index === columns.length - 1} onSelect={event => { event.preventDefault(); onMove(column.id, 1); }}>
                  <ArrowDown aria-hidden /> Adiar {column.label}
                </DropdownMenuItem>
              </Fragment>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem onSelect={onReset}>Restaurar padrão da tabela</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
