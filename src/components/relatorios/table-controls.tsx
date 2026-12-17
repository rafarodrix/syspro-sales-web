"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Settings2 } from "lucide-react";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { alternarColuna, moverColuna } from "@/lib/table-engine";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";

type Density = ConfiguracaoTabela["density"];
type Draft = { density: Density; ordemColunas: string[]; visibleColumnIds: string[]; larguras: Record<string, number> };

export function TableControls({ pronto, density, columns, visibleIds, larguras, onApply, onReset }: {
  pronto: boolean;
  density: Density;
  columns: readonly { id: string; label: string }[];
  visibleIds: readonly string[];
  larguras: Record<string, number>;
  onApply: (value: Draft) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const labels = new Map(columns.map(c => [c.id, c.label]));
  function abrir(value: boolean) {
    setOpen(value);
    setDraft(value ? { density, ordemColunas: columns.map(c => c.id), visibleColumnIds: [...visibleIds], larguras: {...larguras} } : null);
  }
  const ordem = draft?.ordemColunas ?? [];
  const visiveis = draft?.visibleColumnIds ?? [];
  const valido = pronto && draft !== null && ordem.length === columns.length &&
    new Set(ordem).size === ordem.length && ordem.every(id => labels.has(id)) &&
    visiveis.length > 0 && new Set(visiveis).size === visiveis.length && visiveis.every(id => labels.has(id));

  return (
    <Popover.Root open={open} onOpenChange={abrir}>
      <Popover.Trigger render={<Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9 text-xs" aria-label="Preferências da tabela" disabled={!pronto}>
          <Settings2 className="size-3.5" aria-hidden /> <span className="hidden sm:inline">Visualização</span>
        </Button>} />
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={12} className="z-50">
        <Popover.Popup className="z-50 w-80 max-w-[calc(100vw-2rem)] max-h-[var(--available-height)] overflow-y-auto rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md" aria-label="Preferências da tabela">
          {draft && <div className="flex flex-col gap-3">
            <fieldset className="space-y-1">
              <legend className="text-xs text-muted-foreground">Densidade</legend>
              <div className="grid grid-cols-2 gap-1">
                {(["compacta","confortavel"] as const).map(value => <Button key={value} type="button" size="sm" variant={draft.density===value?"secondary":"outline"} aria-pressed={draft.density===value} onClick={()=>setDraft(d=>d&&({...d,density:value}))}>{value==="compacta"?"Compacta":"Confortável"}</Button>)}
              </div>
            </fieldset>
            <div className="border-t border-border pt-2">
              <p aria-live="polite" className="mb-1 text-xs text-muted-foreground">Colunas · {visiveis.length} de {ordem.length}</p>
              <div className="max-h-[min(50dvh,24rem)] overflow-y-auto">
                {ordem.map((id,index)=>{
                  const checked=visiveis.includes(id);
                  const label=labels.get(id)??id;
                  return <div key={id} className="flex min-w-0 items-center gap-1 rounded-md hover:bg-muted/50">
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 px-1 text-sm sm:min-h-9 any-pointer-coarse:min-h-11">
                      <input type="checkbox" className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-primary" checked={checked} disabled={checked&&visiveis.length===1} onChange={e=>{const value=e.target.checked;setDraft(d=>d&&({...d,visibleColumnIds:alternarColuna(d.visibleColumnIds,id,value)}));}}/>
                      <span className="min-w-0 break-words">{label}</span>
                    </label>
                    {([-1,1] as const).map(direction=>{
                      const Icon=direction===-1?ChevronUp:ChevronDown;
                      const nome=(direction===-1?"Subir ":"Descer ")+label;
                      return <Button key={direction} type="button" variant="ghost" size="icon-sm" className={cn("size-11 shrink-0 sm:size-8")} disabled={direction===-1?index===0:index===ordem.length-1} aria-label={nome} title={nome} onClick={()=>setDraft(d=>d&&({...d,ordemColunas:moverColuna(d.ordemColunas,id,direction)}))}><Icon className="size-4" aria-hidden/></Button>;
                    })}
                  </div>;
                })}
              </div>
            </div>
            <div className="border-t border-border pt-2">
              <Button type="button" variant="ghost" size="sm" disabled={!Object.keys(draft.larguras).length} onClick={()=>setDraft(d=>d&&({...d,larguras:{}}))}>Restaurar larguras</Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
              <Button type="button" size="sm" variant="ghost" onClick={()=>{onReset();abrir(false);}}>Restaurar tudo</Button>
              <Button type="button" size="sm" variant="outline" onClick={()=>abrir(false)}>Cancelar</Button>
              <Button type="button" size="sm" disabled={!valido} onClick={()=>{if(valido&&draft){onApply(draft);abrir(false);}}}>Aplicar</Button>
            </div>
          </div>}
        </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
