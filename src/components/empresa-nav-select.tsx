"use client";

import { useState, useTransition, useRef, useEffect, useMemo } from "react";
import { Building2Icon, ChevronDown, Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface EmpresaOption {
  id: string;
  razaoSocial: string;
  cnpj: string;
  grupoId?: string;
  grupoNome?: string;
}

export function EmpresaNavSelect({ empresas, empresaSelecionada = "" }: {
  empresas: EmpresaOption[];
  empresaSelecionada?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const consolidavel = ["/dashboard", "/vendas", "/relatorios"].includes(pathname);
  const searchParams = useSearchParams();
  const [aberto, setAberto] = useState(false);
  const [pendente, startTransition] = useTransition();
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const emTroca = useRef(false);
  const inicioTroca = useRef<{ inicio: number; alvo: string } | null>(null);
  const atual = empresaSelecionada || empresas[0]?.id || "";
  const idsAtuais = useMemo(() => atual === "todas" ? empresas.map(e => e.id) : atual.split(",").filter(Boolean), [atual, empresas]);
  const grupos = useMemo(() => {
    const mapa = new Map<string, { nome: string; ids: string[] }>();
    for (const empresa of empresas) {
      if (!empresa.grupoId) continue;
      const grupo = mapa.get(empresa.grupoId) ?? { nome: empresa.grupoNome || "Grupo empresarial", ids: [] };
      grupo.ids.push(empresa.id);
      mapa.set(empresa.grupoId, grupo);
    }
    return [...mapa.entries()].filter(([,g])=>g.ids.length>1);
  }, [empresas]);
  const selecionadosSet = useMemo(() => new Set(selecionados), [selecionados]);
  const nome = atual === "todas" || idsAtuais.length > 1
    ? `Consolidado (${idsAtuais.length})`
    : empresas.find(e => e.id === atual)?.razaoSocial ?? "Empresa";

  useEffect(() => {
    if (!pendente) {
      emTroca.current = false;
      const troca = inicioTroca.current;
      if (troca) {
        performance.measure("reports:company-switch", { start: troca.inicio, end: performance.now(), detail: { success: atual === troca.alvo } });
        inicioTroca.current = null;
      }
    }
  }, [pendente, atual]);

  useEffect(() => {
    if (!atual) return;
    document.cookie = `syspro_empresa_ativa=${encodeURIComponent(atual)}; path=/; max-age=2592000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }, [atual]);

  function abrir(open: boolean) {
    if (open) { setSelecionados(idsAtuais); setBusca(""); }
    setAberto(open);
  }

  function aplicar(ids: string[]) {
    if (emTroca.current || !ids.length || (!consolidavel && ids.length !== 1)) return;
    const solicitados = new Set(ids);
    const validos = empresas.filter(e => solicitados.has(e.id)).map(e => e.id);
    if (validos.length !== ids.length) return;
    const alvo = consolidavel && validos.length === empresas.length ? "todas" : validos.join(",");
    const atuais = new Set(idsAtuais);
    if (alvo === atual || (validos.length === idsAtuais.length && validos.every(id => atuais.has(id)))) {
      setAberto(false);
      return;
    }
    emTroca.current = true;
    inicioTroca.current = { inicio: performance.now(), alvo };
    setAberto(false);
    const params = new URLSearchParams(searchParams.toString());
    params.set("empresa", alvo);
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  if (empresas.length <= 1) return null;
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const visiveis = empresas.filter(e => !termo || e.razaoSocial.toLocaleLowerCase("pt-BR").includes(termo) || e.grupoNome?.toLocaleLowerCase("pt-BR").includes(termo) || e.cnpj.includes(termo) || (/\d/.test(termo) && e.cnpj.replace(/\D/g, "").includes(termo.replace(/\D/g, ""))));

  return <Dialog open={aberto} onOpenChange={abrir}>
    <DialogTrigger asChild>
      <Button variant="outline" disabled={pendente} aria-busy={pendente} aria-label={pendente ? "Trocando empresa" : `Selecionar empresa: ${nome}`} title={nome} className="min-h-11 max-w-[48vw] gap-2 px-2 sm:min-h-9 sm:max-w-64">
        {pendente ? <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden /> : <Building2Icon className="size-4 shrink-0 text-primary" aria-hidden />}
        <span className="truncate">{pendente ? "Trocando..." : nome}</span>
        <ChevronDown className="size-3 shrink-0" aria-hidden />
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
      <DialogTitle>Selecionar empresa</DialogTitle>
      <DialogDescription>{consolidavel ? "Escolha uma filial ou combine várias empresas em uma consulta." : "Este módulo exige uma única empresa."}</DialogDescription>
      <label className="text-xs font-medium">Buscar empresa
        <input value={busca} onChange={e => setBusca(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-base" placeholder="Razão social ou CNPJ" />
      </label>
      {consolidavel && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => aplicar(empresas.map(e => e.id))} className="min-h-11">Todas as empresas</Button>{grupos.map(([id,grupo])=><Button key={id} variant="outline" className="min-h-11 max-w-full whitespace-normal" onClick={()=>aplicar(grupo.ids)}>{grupo.nome} ({grupo.ids.length})</Button>)}</div>}
      <div className="max-h-[40dvh] overflow-y-auto divide-y divide-linha">
        {visiveis.map(emp => <div key={emp.id} className="flex items-center gap-2 py-2">
          <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
            <input type={consolidavel ? "checkbox" : "radio"} name={consolidavel ? undefined : "empresa-individual"} checked={selecionadosSet.has(emp.id)} onChange={e => setSelecionados(prev => !consolidavel ? [emp.id] : e.target.checked ? [...prev, emp.id] : prev.filter(id => id !== emp.id))} className="size-5 shrink-0 accent-primary" />
            <span className="min-w-0 break-words"><span className="block font-medium">{emp.razaoSocial}</span><span className="block text-xs text-muted-foreground">{emp.cnpj}</span>{emp.grupoNome && <span className="block text-xs text-muted-foreground">{emp.grupoNome}</span>}</span>
          </label>
          <Button variant="ghost" className="min-h-11 shrink-0" onClick={() => aplicar([emp.id])}>Apenas esta</Button>
        </div>)}
        {!visiveis.length && <p className="py-3 text-sm text-muted-foreground">Nenhuma empresa encontrada.</p>}
      </div>
      <Button disabled={!selecionados.length || (!consolidavel && selecionados.length !== 1)} className="min-h-11 w-full" onClick={() => aplicar(selecionados)}>Aplicar seleção ({selecionados.length})</Button>
    </DialogContent>
  </Dialog>;
}
