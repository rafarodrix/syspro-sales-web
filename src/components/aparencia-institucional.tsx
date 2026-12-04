"use client";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { useAppearance } from "@/components/theme-provider";
import { salvarAparenciaInstitucional } from "@/app/actions/appearance";
import { PALETAS, PALETA_PADRAO, BASES, BASE_PADRAO, type Base, type Paleta } from "@/lib/appearance";
import { Button } from "@/components/ui/button";

export function AparenciaInstitucional() {
  const { paleta, base } = useAppearance();
  const [rascunho, setRascunho] = useState<Paleta>(paleta);
  const [baseRascunho, setBaseRascunho] = useState<Base>(base);
  const [modo, setModo] = useState<"light" | "dark">("light");
  const [salvando, setSalvando] = useState(false);
  const envio = useRef(false);
  async function salvar() {
    if (envio.current) return;
    envio.current = true;
    setSalvando(true);
    try {
      if (!await salvarAparenciaInstitucional(rascunho, baseRascunho)) throw new Error("Não autorizado ou inválido");
      toast.success("Aparência institucional salva.");
    } catch { toast.error("Não foi possível salvar a aparência institucional."); }
    finally { envio.current = false; setSalvando(false); }
  }
  return (
    <section aria-labelledby="identidade-visual" className="max-w-3xl space-y-4">
      <div><h2 id="identidade-visual" className="titulo-secao">Identidade visual</h2><p className="text-sm text-muted-foreground">O fundo e a cor primária são compartilhados por todos os usuários, inclusive no login. Cada usuário escolhe seu modo de exibição.</p></div>
      <fieldset disabled={salvando} className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Fundo e superfícies</legend>
        {BASES.map(item => <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-linha p-3">
          <input type="radio" name="base" value={item.id} checked={baseRascunho === item.id} onChange={() => setBaseRascunho(item.id)} className="size-4 accent-primary" />
          <span data-preview-mode="light" data-preview-base={item.id} className="flex gap-0.5 rounded border border-linha bg-background p-1" aria-hidden><span className="size-4 rounded-sm bg-muted"/><span className="size-4 rounded-sm border border-linha bg-card"/></span>
          <span className="text-sm font-medium">{item.label}</span>
        </label>)}
      </fieldset>
      <fieldset disabled={salvando} className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Cor primária</legend>
        {PALETAS.map(item => <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-linha p-3">
          <input type="radio" name="paleta" value={item.id} checked={rascunho === item.id} onChange={() => setRascunho(item.id)} className="size-4 accent-primary" />
          <span data-preview-mode="light" data-preview-palette={item.id} className="size-6 rounded bg-primary" aria-hidden />
          <span className="text-sm font-medium">{item.label}</span>
        </label>)}
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-medium">Pré-visualização</h3><div role="group" aria-label="Modo da prévia"><Button variant={modo === "light" ? "secondary" : "ghost"} aria-pressed={modo === "light"} onClick={() => setModo("light")}>Claro</Button><Button variant={modo === "dark" ? "secondary" : "ghost"} aria-pressed={modo === "dark"} onClick={() => setModo("dark")}>Escuro</Button></div></div>
      <div data-preview-mode={modo} data-preview-palette={rascunho} data-preview-base={baseRascunho} className="space-y-3 rounded-lg border border-linha bg-background p-4 text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">Dashboard executivo</span><span className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground">Consultar</span></div>
        <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-md bg-card p-3"><p className="text-xs text-muted-foreground">Faturamento</p><p className="num text-xl font-semibold">R$ 184.500</p><p className="text-sm text-sucesso">↑ 8,6%</p></div><div className="rounded-md bg-card p-3"><p className="text-xs text-muted-foreground">Margem</p><p className="num text-xl font-semibold">28,4%</p><p className="text-sm text-erro">↓ 1,2 p.p.</p></div></div>
        <svg viewBox="0 0 280 64" className="h-20 w-full" role="img" aria-label="Exemplo ilustrativo de tendência crescente"><path d="M0 55 L40 40 L80 45 L120 22 L160 32 L200 12 L240 20 L280 4" fill="none" stroke="var(--primary)" strokeWidth="2" /></svg>
        <p className="text-xs text-muted-foreground">Dados ilustrativos. A prévia não modifica o sistema até salvar.</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={salvando} onClick={() => { setRascunho(PALETA_PADRAO); setBaseRascunho(BASE_PADRAO); }}>Restaurar padrão</Button><Button disabled={salvando || (rascunho === paleta && baseRascunho === base)} onClick={() => void salvar()}>{salvando ? "Salvando..." : "Salvar aparência"}</Button></div>
    </section>
  );
}
