"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Activity,
  Plus,
  Trash2,
  Edit2,
  Ellipsis,
  ChevronDown,
} from "lucide-react";
import { agruparServidores } from "@/lib/servidor-syspro";
import { executarMutacaoAdministrativa } from "@/lib/admin-request";
import { Drawer } from "@/components/ui/drawer";
import { ReportTable } from "@/components/relatorios/report-table";
import { DataFilterBar } from "@/components/data-filter-bar";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface EmpresaRow {
  id: string;
  cnpj: string;
  razaoSocial: string;
  empresaCodigo: string;
  ativa: boolean;
  sysproBaseUrl: string;
  sysproUseIis: boolean;
  tokenConfigurado: boolean;
  coberturaCriticaDias: number;
  coberturaAtencaoDias: number;
  coberturaExcessoDias: number;
  coberturaCompraDias: number;
  grupoEstoquePadrao: string;
}

interface Props {
  empresas: EmpresaRow[];
}

interface TesteResultado {
  ok: boolean;
  verificadoEm?: string;
  status?: number;
  latencyMs?: number;
  urlTestada?: string;
  registrosRetornados?: number;
  mensagem?: string;
  sugestao?: string;
  error?: string;
}

function formatarCnpj(cnpj: string) {
  const v = cnpj.replace(/\D/g, "").slice(0, 14);
  if (v.length <= 2) return v;
  if (v.length <= 5) return `${v.slice(0, 2)}.${v.slice(2)}`;
  if (v.length <= 8) return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5)}`;
  if (v.length <= 12)
    return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8)}`;
  return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12, 14)}`;
}

function limitesCoberturaValidos(critico: number, atencao: number, excesso: number, compra: number) {
  return [critico, atencao, excesso, compra].every((valor) => Number.isInteger(valor) && valor >= 1 && valor <= 365)
    && critico < atencao
    && atencao < excesso;
}

export function ConfiguracaoClient({ empresas }: Props) {
  const router = useRouter();
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [estoqueAberto, setEstoqueAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [visao, setVisao] = useState<"empresas" | "servidores">("empresas");
  const [diagnosticoId, setDiagnosticoId] = useState<string | null>(null);
  const [statusFiltro, setStatusFiltro] = useState("todas");
  const testeEmCurso = useRef(false);

  const [empresaParaEditar, setEmpresaParaEditar] = useState<EmpresaRow | null>(null);
  const [cnpj, setCnpj] = useState("");
  const [razao, setRazao] = useState("");
  const [codigo, setCodigo] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [useIis, setUseIis] = useState("false");
  const [token, setToken] = useState("");
  const [removerToken, setRemoverToken] = useState(false);
  const [ativa, setAtiva] = useState(true);
  const [coberturaCritica, setCoberturaCritica] = useState(7);
  const [coberturaAtencao, setCoberturaAtencao] = useState(15);
  const [coberturaExcesso, setCoberturaExcesso] = useState(90);
  const [coberturaCompra, setCoberturaCompra] = useState(30);
  const [grupoEstoquePadrao, setGrupoEstoquePadrao] = useState("GERAL");
  const [salvando, setSalvando] = useState(false);
  const envio = useRef(false);

  // Exclusão
  const [empresaParaExcluir, setEmpresaParaExcluir] = useState<EmpresaRow | null>(null);

  // Testes de Conexão
  const [empresaTestandoId, setEmpresaTestandoId] = useState<string | null>(null);
  const [resultadoTestePorEmpresa, setResultadoTestePorEmpresa] = useState<Record<string, TesteResultado>>({});

  async function testarConexaoEmpresa(empresa: { id: string }) {
    if (testeEmCurso.current) return;
    testeEmCurso.current = true;
    setEmpresaTestandoId(empresa.id);
    try {
      const res = await fetch("/api/configuracao/testar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId: empresa.id,
        }),
      });
      const resposta: TesteResultado = await res.json();
      const data: TesteResultado = { ...resposta, ok: res.ok && resposta.ok === true, verificadoEm: new Date().toISOString() };
      setResultadoTestePorEmpresa((prev) => ({ ...prev, [empresa.id]: data }));
      if (data.ok) {
        toast.success(`Conexão OK (${data.latencyMs}ms)`, {
          description: data.mensagem,
        });
      } else {
        toast.error("Falha na conexão", {
          description: data.error,
        });
      }
    } catch {
      setResultadoTestePorEmpresa(prev => ({ ...prev, [empresa.id]: { ok: false, error: "Não foi possível concluir o teste.", verificadoEm: new Date().toISOString() } }));
      toast.error("Erro ao disparar teste de conexão");
    } finally {
      testeEmCurso.current = false;
      setEmpresaTestandoId(null);
    }
  }

  function abrirFormulario(empresa: EmpresaRow | null = null) {
    setEmpresaParaEditar(empresa);
    setEstoqueAberto(false);
    setCnpj(formatarCnpj(empresa?.cnpj ?? ""));
    setRazao(empresa?.razaoSocial ?? "");
    setCodigo(empresa?.empresaCodigo ?? "");
    setBaseUrl(empresa?.sysproBaseUrl ?? "");
    setUseIis(empresa?.sysproUseIis ? "true" : "false");
    setToken("");
    setRemoverToken(false);
    setAtiva(empresa?.ativa ?? true);
    setCoberturaCritica(empresa?.coberturaCriticaDias ?? 7);
    setCoberturaAtencao(empresa?.coberturaAtencaoDias ?? 15);
    setCoberturaExcesso(empresa?.coberturaExcessoDias ?? 90);
    setCoberturaCompra(empresa?.coberturaCompraDias ?? 30);
    setGrupoEstoquePadrao(empresa?.grupoEstoquePadrao ?? "GERAL");
    setCadastroAberto(true);
  }

  function fecharFormulario() {
    if (envio.current) return;
    setCadastroAberto(false);
    setEmpresaParaEditar(null);
    setToken("");
    setRemoverToken(false);
  }

  async function salvarEmpresa(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (envio.current) return;
    const limpoCnpj = cnpj.replace(/\D/g, "");
    if (limpoCnpj.length !== 14 || !razao.trim() || !codigo.trim() || !baseUrl.trim()) {
      toast.error("Informe CNPJ, razão social, código Syspro e endereço do servidor.");
      return;
    }
    if (!limitesCoberturaValidos(coberturaCritica, coberturaAtencao, coberturaExcesso, coberturaCompra)) {
      setEstoqueAberto(true);
      toast.error("Revise os limites: crítico < atenção < excesso, entre 1 e 365 dias.");
      return;
    }
    const editando = empresaParaEditar !== null;
    envio.current = true;
    setSalvando(true);
    try {
      const res = await executarMutacaoAdministrativa("/api/empresas", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(empresaParaEditar ? { id: empresaParaEditar.id, ativa } : {}),
          cnpj: limpoCnpj,
          razaoSocial: razao.trim(),
          empresaCodigo: codigo.trim(),
          sysproBaseUrl: baseUrl.trim(),
          sysproUseIis: useIis === "true",
          ...(removerToken ? {sysproToken: ""} : token.trim() ? {sysproToken: token.trim()} : {}),
          coberturaCriticaDias: coberturaCritica,
          coberturaAtencaoDias: coberturaAtencao,
          coberturaExcessoDias: coberturaExcesso,
          coberturaCompraDias: coberturaCompra,
          grupoEstoquePadrao: grupoEstoquePadrao.trim() || "GERAL",
        }),
      });
      if (!res.ok) { toast.error(res.error ?? "Não foi possível salvar a empresa."); return; }
      setResultadoTestePorEmpresa({});
      toast.success(editando ? "Empresa atualizada." : "Empresa cadastrada.");
      setCadastroAberto(false);
      setEmpresaParaEditar(null);
      setToken("");
      setRemoverToken(false);
      router.refresh();
    } finally {
      envio.current = false;
      setSalvando(false);
    }
  }

  async function alternarAtiva(empresa: EmpresaRow) {
    const res = await executarMutacaoAdministrativa("/api/empresas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: empresa.id, ativa: !empresa.ativa }),
    });
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao alterar status da empresa");
      return;
    }
    toast.success(empresa.ativa ? "Empresa desativada" : "Empresa ativada");
    router.refresh();
  }

  async function confirmarExclusao() {
    if (!empresaParaExcluir) return;
    const res = await executarMutacaoAdministrativa(`/api/empresas?id=${empresaParaExcluir.id}`, {
      method: "DELETE",
    });
    setEmpresaParaExcluir(null);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao excluir empresa");
      return;
    }
    toast.success("Empresa excluída com sucesso");
    router.refresh();
  }

  const servidores = agruparServidores(empresas);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const digitos = termo.replace(/\D/g, "");
  const filtradas = empresas.filter(e => (statusFiltro === "todas" || e.ativa === (statusFiltro === "ativas")) && (!termo || e.razaoSocial.toLocaleLowerCase("pt-BR").includes(termo) || e.empresaCodigo.toLowerCase().includes(termo) || (digitos.length > 0 && /^[\d.\/-]+$/.test(termo) && e.cnpj.replace(/\D/g, "").includes(digitos))));
  return (
    <div className="min-w-0 space-y-4">
      <Drawer aberto={cadastroAberto} onOpenChange={open => { if (!open) fecharFormulario(); }} titulo={empresaParaEditar ? "Editar empresa" : "Nova empresa"} largura="640px" meta="Identificação, integração e estoque">
        <form onSubmit={salvarEmpresa} aria-busy={salvando} className="space-y-6 p-4 sm:p-6">
          <fieldset disabled={salvando} className="min-w-0 space-y-6">
            <section aria-labelledby="empresa-identificacao" className="space-y-3">
              <h3 id="empresa-identificacao" className="titulo-secao">Identificação</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="empresa-cnpj">CNPJ</Label><Input id="empresa-cnpj" inputMode="numeric" required value={cnpj} onChange={e => setCnpj(formatarCnpj(e.target.value))} /></div>
                <div className="space-y-2"><Label htmlFor="empresa-codigo">Código Syspro</Label><Input id="empresa-codigo" required value={codigo} onChange={e => setCodigo(e.target.value)} /></div>
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="empresa-razao">Razão social</Label><Input id="empresa-razao" required value={razao} onChange={e => setRazao(e.target.value)} /></div>
              </div>
              {empresaParaEditar && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={ativa} onChange={e => setAtiva(e.target.checked)} className="size-4 accent-primary" /> Empresa ativa</label>}
            </section>
            <section aria-labelledby="empresa-integracao" className="space-y-3 border-t border-linha pt-4">
              <h3 id="empresa-integracao" className="titulo-secao">Integração Syspro</h3>
              <div className="space-y-2"><Label htmlFor="empresa-url">URL da API Syspro</Label><Input id="empresa-url" required value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://servidor:porta" autoComplete="off" /></div>
              <div className="space-y-2"><Label htmlFor="empresa-iis">Modo de conexão</Label><select id="empresa-iis" className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm" value={useIis} onChange={e => setUseIis(e.target.value)}><option value="false">Direto (sem IIS)</option><option value="true">Com IIS</option></select></div>
              <div className="space-y-2"><Label htmlFor="empresa-token">Token da API Syspro</Label>
                {empresaParaEditar && <p className="text-xs text-muted-foreground">{empresaParaEditar.tokenConfigurado ? "Credencial configurada. O valor não é exibido." : "Nenhuma credencial configurada."}</p>}
                <Input id="empresa-token" type="password" autoComplete="new-password" maxLength={200} disabled={salvando || removerToken} value={token} onChange={e => setToken(e.target.value)} placeholder="Novo token (opcional)" />
                {empresaParaEditar && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={removerToken} onChange={e => {setRemoverToken(e.target.checked);setToken("");}} className="size-4 accent-primary" /> Remover credencial do servidor</label>}
                <p className="text-xs text-muted-foreground">Em branco: mantém o token da origem ou usa o do destino. Alterar ou remover afeta todas as filiais da mesma origem e modo.</p>
              </div>
            </section>
            <details open={estoqueAberto} onToggle={e => setEstoqueAberto(e.currentTarget.open)} className="group rounded-lg border border-linha">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary marker:hidden">Estoque e cobertura <ChevronDown className="size-4 text-muted-foreground group-open:rotate-180" aria-hidden /></summary>
              <div className="space-y-3 border-t border-linha p-3">
              <p className="text-xs text-muted-foreground">Limites entre 1 e 365 dias, na ordem crítico &lt; atenção &lt; excesso.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <CampoDias id="empresa-critico" rotulo="Crítico abaixo de" valor={coberturaCritica} onChange={setCoberturaCritica} />
                <CampoDias id="empresa-atencao" rotulo="Atenção abaixo de" valor={coberturaAtencao} onChange={setCoberturaAtencao} />
                <CampoDias id="empresa-excesso" rotulo="Excesso acima de" valor={coberturaExcesso} onChange={setCoberturaExcesso} />
                <CampoDias id="empresa-compra" rotulo="Alvo inicial de compras" valor={coberturaCompra} onChange={setCoberturaCompra} />
              </div>
              <div className="space-y-2"><Label htmlFor="empresa-grupo">Grupo(s) de estoque</Label><Input id="empresa-grupo" value={grupoEstoquePadrao} onChange={e => setGrupoEstoquePadrao(e.target.value.toUpperCase())} placeholder="GERAL (1);GERAL (2)" /><p className="text-xs text-muted-foreground">GERAL: todos os depósitos. GERAL (2): depósito específico. Separe grupos por ponto e vírgula.</p></div>
              </div>
            </details>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-4"><Button type="button" variant="outline" disabled={salvando} onClick={fecharFormulario}>Cancelar</Button><Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar empresa"}</Button></div>
        </form>
      </Drawer>


      <div className="flex flex-wrap items-center gap-2">
        <Button variant={visao === "empresas" ? "secondary" : "ghost"} aria-pressed={visao === "empresas"} onClick={() => setVisao("empresas")}>Empresas ({empresas.length})</Button>
        <Button variant={visao === "servidores" ? "secondary" : "ghost"} aria-pressed={visao === "servidores"} onClick={() => setVisao("servidores")}>Servidores ({servidores.length})</Button>
      </div>
      {visao === "empresas" ? <>
        <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Nome, CNPJ ou código" temFiltrosAtivos={Boolean(busca.trim()) || statusFiltro !== "todas"} onLimpar={() => { setBusca(""); setStatusFiltro("todas"); }}>
          <select aria-label="Situação cadastral" className="min-h-11 rounded-md border bg-background px-3 text-sm sm:min-h-9" value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)}><option value="todas">Todas</option><option value="ativas">Ativas</option><option value="inativas">Inativas</option></select>
          <Button className="min-h-11 sm:min-h-9" onClick={() => abrirFormulario()}><Plus className="size-4" /> Nova empresa</Button>
        </DataFilterBar>
        <ReportTable label="empresas"  data={filtradas} rowKey={e => e.id} showExport={false} ordenacaoInicial={{ id: "empresa", descending: false }}
          columns={[
            { id: "empresa", header: "Empresa", kind: "name", value: e => e.razaoSocial, cell: e => <div><span className="block font-medium">{e.razaoSocial}</span><span className="block num text-xs text-muted-foreground">{formatarCnpj(e.cnpj)} · cód. {e.empresaCodigo}</span></div> },
            { id: "servidor", header: "Servidor", kind: "name", value: e => e.sysproBaseUrl, cell: e => <div><span className="block max-w-64 truncate" title={e.sysproBaseUrl}>{e.sysproBaseUrl || "Não configurado"}</span><span className="text-xs text-muted-foreground">{e.sysproUseIis ? "IIS" : "Direto"} · {e.tokenConfigurado ? "Token configurado" : "Sem token"}</span></div> },
            { id: "status", header: "Status", kind: "name", value: e => e.ativa ? "Ativa" : "Inativa", cell: e => <span className={e.ativa ? "text-positivo" : "text-muted-foreground"}>{e.ativa ? "Ativa" : "Inativa"}</span> },
            { id: "diagnostico", header: "Conexão", kind: "name", cell: e => { const teste = resultadoTestePorEmpresa[e.id]; return <span className={teste ? teste.ok ? "text-positivo" : "text-negativo" : "text-muted-foreground"}>{empresaTestandoId === e.id ? "Testando..." : teste ? teste.ok ? "Confirmada" : "Falhou" : "Não testada"}</span>; } },
            { id: "acoes", header: "Ações", cell: e => <div className="flex justify-end"><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-11 sm:size-9" aria-label={`Ações de ${e.razaoSocial}`}><Ellipsis /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-52"><DropdownMenuItem onSelect={() => abrirFormulario(e)}><Edit2 />Editar</DropdownMenuItem><DropdownMenuItem disabled={empresaTestandoId !== null} onSelect={() => { setDiagnosticoId(e.id); void testarConexaoEmpresa(e); }}><Activity />Testar conexão</DropdownMenuItem><DropdownMenuItem disabled={empresaTestandoId !== null} onSelect={() => void alternarAtiva(e)}>{e.ativa ? "Desativar" : "Ativar"}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onSelect={() => setEmpresaParaExcluir(e)}><Trash2 />Excluir</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div> },
          ]}
        />
      </> : <ReportTable label="servidores"  data={servidores} rowKey={s => s.chave} showExport={false} columns={[
        { id: "servidor", header: "Servidor", kind: "name", value: s => s.empresas[0].sysproBaseUrl, cell: s => <span className="break-all">{s.empresas[0].sysproBaseUrl || "Não configurado"}</span> },
        { id: "modo", header: "Modo", kind: "name", value: s => s.empresas[0].sysproUseIis ? "IIS" : "Direto", cell: s => s.empresas[0].sysproUseIis ? "IIS" : "Direto" },
        { id: "filiais", header: "Filiais", kind: "number", value: s => s.empresas.length, cell: s => s.empresas.length },
      ]} detalhePrimeiraColuna detalheEm="drawer" tituloDetalhe={s => s.empresas[0].sysproBaseUrl || "Servidor"} renderDetalhe={s => <div className="divide-y divide-linha">{s.empresas.map(e => <div key={e.id} className="flex items-center justify-between gap-2 py-3"><span className="text-sm">{e.razaoSocial}</span><Button variant="ghost" onClick={() => { setBusca(e.razaoSocial); setStatusFiltro("todas"); setVisao("empresas"); }}>Ver empresa</Button></div>)}</div>} />}
      <Drawer aberto={Boolean(diagnosticoId)} onOpenChange={open => { if (!open) setDiagnosticoId(null); }} titulo="Diagnóstico de conexão" meta={empresas.find(e => e.id === diagnosticoId)?.razaoSocial}>
        <div className="space-y-3 p-4">{diagnosticoId && (empresaTestandoId === diagnosticoId ? <p role="status">Testando conexão...</p> : resultadoTestePorEmpresa[diagnosticoId] ? <><p className="font-medium">{resultadoTestePorEmpresa[diagnosticoId].ok ? "Conexão confirmada" : "Falha na conexão"}</p><p className="text-sm text-muted-foreground">{resultadoTestePorEmpresa[diagnosticoId].mensagem || resultadoTestePorEmpresa[diagnosticoId].error}</p><p className="text-sm">{resultadoTestePorEmpresa[diagnosticoId].latencyMs !== undefined ? `${resultadoTestePorEmpresa[diagnosticoId].latencyMs} ms` : ""}</p><p className="text-sm text-muted-foreground">{resultadoTestePorEmpresa[diagnosticoId].sugestao}</p></> : null)}</div>
      </Drawer>

      {/* Modal de Confirmação de Exclusão */}
      <Dialog open={Boolean(empresaParaExcluir)} onOpenChange={(open) => !open && setEmpresaParaExcluir(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive">
              Excluir Empresa
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tem certeza que deseja excluir a empresa{" "}
              <strong className="text-foreground">{empresaParaExcluir?.razaoSocial}</strong>? Esta ação é irreversível.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEmpresaParaExcluir(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={confirmarExclusao}
            >
              Excluir Empresa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CampoDias({
  id,
  rotulo,
  valor,
  onChange,
}: {
  id: string;
  rotulo: string;
  valor: number;
  onChange: (valor: number) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs font-semibold">{rotulo}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          value={valor}
          onChange={(evento) => onChange(Number(evento.target.value))}
          className="pr-12 num text-base sm:text-sm"
        />
        <span className="pointer-events-none absolute right-3 top-2.5 text-[11px] text-muted-foreground">dias</span>
      </div>
    </div>
  );
}
