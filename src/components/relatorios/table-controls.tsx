"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Settings2 } from "lucide-react";
import { Popover } from "@base-ui/react/popover";
import { Tabs } from "@base-ui/react/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { alternarColuna, conciliarOrdemFixa, moverColuna, limitarLargura, MIN_LARGURA, MAX_LARGURA } from "@/lib/table-engine";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";

type Density = ConfiguracaoTabela["density"];
type Draft = { density: Density; ordemColunas: string[]; visibleColumnIds: string[]; larguras: Record<string, number> };
type Coluna = { id: string; label: string; required?: boolean; fixed?: boolean };
const SECOES = [
  { id: "exibicao", label: "Exibição" }, { id: "colunas", label: "Colunas" },
  { id: "ordem", label: "Ordem" }, { id: "larguras", label: "Larguras" },
] as const;

export function TableControls({ pronto, atual, padrao, columns, onApply }: {
  pronto: boolean;
  atual: Draft;
  padrao: Draft;
  columns: readonly Coluna[];
  onApply: (value: Draft) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const catalogo = new Map(columns.map(c => [c.id, c]));
  const obrigatoria = (id: string) => !!(catalogo.get(id)?.required || catalogo.get(id)?.fixed);
  function abrir(value: boolean) {
    setOpen(value);
    setDraft(value ? { ...atual, ordemColunas: [...atual.ordemColunas], visibleColumnIds: [...atual.visibleColumnIds], larguras: {...atual.larguras} } : null);
  }
  const ordem = draft?.ordemColunas ?? [];
  const visiveis = draft?.visibleColumnIds ?? [];
  const moveis = ordem.filter(id => !catalogo.get(id)?.fixed);
  const valido = pronto && draft !== null && ordem.length === columns.length &&
    new Set(ordem).size === ordem.length && ordem.every(id => catalogo.has(id)) &&
    visiveis.length > 0 && new Set(visiveis).size === visiveis.length && visiveis.every(id => catalogo.has(id)) &&
    columns.every(c => !obrigatoria(c.id) || visiveis.includes(c.id)) &&
    Object.entries(draft.larguras).every(([id, v]) => catalogo.has(id) && Number.isInteger(v) && v >= MIN_LARGURA && v <= MAX_LARGURA);
  const restaurar = (campo: keyof Draft) => setDraft(d => d && ({ ...d, [campo]: padrao[campo] }));
  function largura(id: string, texto: string) {
    setDraft(d => {
      if (!d) return d;
      const larguras = { ...d.larguras };
      if (texto === "") delete larguras[id];
      else larguras[id] = Number(texto);
      return { ...d, larguras };
    });
  }

  return (
    <Popover.Root open={open} onOpenChange={abrir}>
      <Popover.Trigger render={<Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9 text-xs" aria-label="Preferências da tabela" disabled={!pronto}>
        <Settings2 className="size-3.5" aria-hidden /> <span className="hidden sm:inline">Visualização</span>
      </Button>} />
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className="z-50 w-[26rem] max-w-[calc(100vw-1rem)] max-h-[var(--available-height)] overflow-y-auto rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md" aria-label="Preferências da tabela">
            {draft && <div className="flex min-w-0 flex-col gap-3">
              <Tabs.Root defaultValue="exibicao" className="min-w-0">
                <Tabs.List className="grid grid-cols-4 gap-0.5 rounded-md bg-muted p-1" aria-label="Configurações de visualização" activateOnFocus>
                  {SECOES.map(secao => <Tabs.Tab key={secao.id} value={secao.id} className="min-h-11 min-w-0 rounded-sm px-0.5 text-xs font-medium text-muted-foreground outline-none data-[active]:bg-background data-[active]:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:min-h-9 any-pointer-coarse:min-h-11">{secao.label}</Tabs.Tab>)}
                </Tabs.List>
                <Tabs.Panel value="exibicao" className="space-y-3 pt-3 outline-none focus-visible:outline-2 focus-visible:outline-ring">
                  <fieldset className="space-y-2">
                    <legend className="text-xs text-muted-foreground">Densidade</legend>
                    <div className="grid grid-cols-2 gap-1">
                      {(["compacta","confortavel"] as const).map(value => <Button key={value} type="button" size="sm" variant={draft.density===value?"secondary":"outline"} aria-pressed={draft.density===value} onClick={()=>setDraft(d=>d&&({...d,density:value}))}>{value==="compacta"?"Compacta":"Confortável"}</Button>)}
                    </div>
                  </fieldset>
                  <Button type="button" variant="ghost" size="sm" onClick={()=>restaurar("density")}>Restaurar densidade</Button>
                </Tabs.Panel>
                <Tabs.Panel value="colunas" className="space-y-2 pt-3 outline-none focus-visible:outline-2 focus-visible:outline-ring">
                  <p aria-live="polite" className="text-xs text-muted-foreground">{visiveis.length} de {ordem.length} colunas</p>
                  <div className="max-h-[min(45dvh,24rem)] overflow-y-auto">
                    {ordem.map(id => <label key={id} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-md px-1 text-sm hover:bg-muted/50 sm:min-h-9 any-pointer-coarse:min-h-11">
                      <input type="checkbox" className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-ring" checked={visiveis.includes(id)} disabled={obrigatoria(id)||(visiveis.includes(id)&&visiveis.length===1)} onChange={e=>{const value=e.target.checked;setDraft(d=>d&&({...d,visibleColumnIds:alternarColuna(d.visibleColumnIds,id,value)}));}}/>
                      <span className="min-w-0 flex-1 break-words">{catalogo.get(id)?.label ?? id}</span>
                      {obrigatoria(id) && <span className="text-xs text-muted-foreground">Obrigatória</span>}
                    </label>)}
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={()=>restaurar("visibleColumnIds")}>Restaurar colunas</Button>
                </Tabs.Panel>
                <Tabs.Panel value="ordem" className="space-y-2 pt-3 outline-none focus-visible:outline-2 focus-visible:outline-ring">
                  <div className="max-h-[min(45dvh,24rem)] overflow-y-auto">
                    {ordem.map(id => {
                      const coluna = catalogo.get(id);
                      const label = coluna?.label ?? id;
                      const indice = moveis.indexOf(id);
                      return <div key={id} className="flex min-w-0 items-center gap-1 rounded-md px-1 hover:bg-muted/50">
                        <span className="min-w-0 flex-1 break-words text-sm">{label}</span>
                        {coluna?.fixed ? <span className="text-xs text-muted-foreground">Fixa</span> :
                          ([-1,1] as const).map(direction => {
                            const Icon=direction===-1?ChevronUp:ChevronDown;
                            const nome=(direction===-1?"Subir ":"Descer ")+label;
                            return <Button key={direction} type="button" variant="ghost" size="icon-sm" className="size-11 shrink-0 sm:size-8 any-pointer-coarse:size-11" disabled={direction===-1?indice<=0:indice===moveis.length-1} aria-label={nome} title={nome} onClick={()=>setDraft(d=>d&&({...d,ordemColunas:conciliarOrdemFixa(columns,moverColuna(moveis,id,direction))}))}><Icon className="size-4" aria-hidden /></Button>;
                          })}
                      </div>;
                    })}
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={()=>restaurar("ordemColunas")}>Restaurar ordem</Button>
                </Tabs.Panel>
                <Tabs.Panel value="larguras" className="space-y-2 pt-3 outline-none focus-visible:outline-2 focus-visible:outline-ring">
                  <p className="text-xs text-muted-foreground">Pixels ({MIN_LARGURA}–{MAX_LARGURA}); vazio usa largura automática.</p>
                  <div className="max-h-[min(45dvh,24rem)] space-y-1 overflow-y-auto">
                    {ordem.map(id => <label key={id} className="flex min-w-0 items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 break-words">{catalogo.get(id)?.label ?? id}</span>
                      <Input type="number" className="w-24 shrink-0" min={MIN_LARGURA} max={MAX_LARGURA} step={1}
                        aria-label={"Largura de " + (catalogo.get(id)?.label ?? id) + " (px)"}
                        value={draft.larguras[id] ?? ""} placeholder="Auto" onChange={e=>largura(id,e.target.value)}
                        onBlur={e=>{if(e.target.value!=="") largura(id,String(limitarLargura(Number(e.target.value))));}} />
                    </label>)}
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={()=>restaurar("larguras")}>Restaurar larguras</Button>
                </Tabs.Panel>
              </Tabs.Root>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <Button type="button" size="sm" variant="ghost" onClick={()=>setDraft({...padrao})}>Restaurar tudo</Button>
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
