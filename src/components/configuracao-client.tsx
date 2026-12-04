"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Activity,
  Plus,
  Trash2,
  Edit2,
  Save,
} from "lucide-react";
import { agruparServidores } from "@/lib/servidor-syspro";
import { executarMutacaoAdministrativa } from "@/lib/admin-request";
import { Drawer } from "@/components/ui/drawer";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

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
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("todas");
  const testeEmCurso = useRef(false);

  // Cadastro de Nova Empresa
  const [cnpj, setCnpj] = useState("");
  const [razao, setRazao] = useState("");
  const [codigo, setCodigo] = useState("");
  const [baseUrl, setBaseUrl] = useState("http://localhost:8080");
  const [useIis, setUseIis] = useState("false");
  const [token, setToken] = useState("");
  const [coberturaCritica, setCoberturaCritica] = useState(7);
  const [coberturaAtencao, setCoberturaAtencao] = useState(15);
  const [coberturaExcesso, setCoberturaExcesso] = useState(90);
  const [coberturaCompra, setCoberturaCompra] = useState(30);
  const [grupoEstoquePadrao, setGrupoEstoquePadrao] = useState("GERAL");
  const [adicionando, setAdicionando] = useState(false);

  // Edição de Empresa
  const [empresaParaEditar, setEmpresaParaEditar] = useState<EmpresaRow | null>(null);
  const [editCnpj, setEditCnpj] = useState("");
  const [editRazao, setEditRazao] = useState("");
  const [editCodigo, setEditCodigo] = useState("");
  const [editBaseUrl, setEditBaseUrl] = useState("");
  const [editUseIis, setEditUseIis] = useState("false");
  const [editToken, setEditToken] = useState("");
  const [removerToken, setRemoverToken] = useState(false);
  const [editAtiva, setEditAtiva] = useState(true);
  const [editCoberturaCritica, setEditCoberturaCritica] = useState(7);
  const [editCoberturaAtencao, setEditCoberturaAtencao] = useState(15);
  const [editCoberturaExcesso, setEditCoberturaExcesso] = useState(90);
  const [editCoberturaCompra, setEditCoberturaCompra] = useState(30);
  const [editGrupoEstoque, setEditGrupoEstoque] = useState("GERAL");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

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

  async function adicionarEmpresa() {
    const limpoCnpj = cnpj.replace(/\D/g, "");
    if (limpoCnpj.length !== 14 || !razao.trim() || !codigo.trim()) {
      toast.error("Preencha CNPJ válido, Razão Social e Código Syspro");
      return;
    }
    if (!baseUrl.trim()) {
      toast.error("Informe a URL da API Syspro da empresa");
      return;
    }
    if (!limitesCoberturaValidos(coberturaCritica, coberturaAtencao, coberturaExcesso, coberturaCompra)) {
      toast.error("Revise os limites: crítico < atenção < excesso, entre 1 e 365 dias.");
      return;
    }

    if (adicionando) return;
    setAdicionando(true);
    const res = await executarMutacaoAdministrativa("/api/empresas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cnpj: limpoCnpj,
        razaoSocial: razao.trim(),
        empresaCodigo: codigo.trim(),
        sysproBaseUrl: baseUrl.trim(),
        sysproUseIis: useIis === "true",
        sysproToken: token.trim(),
        coberturaCriticaDias: coberturaCritica,
        coberturaAtencaoDias: coberturaAtencao,
        coberturaExcessoDias: coberturaExcesso,
        coberturaCompraDias: coberturaCompra,
        grupoEstoquePadrao: grupoEstoquePadrao.trim() || "GERAL",
      }),
    });
    setAdicionando(false);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao cadastrar empresa");
      return;
    }
    setResultadoTestePorEmpresa({});
    toast.success("Empresa cadastrada com sucesso!");
    setCnpj("");
    setRazao("");
    setCodigo("");
    setBaseUrl("http://localhost:8080");
    setUseIis("false");
    setToken("");
    setGrupoEstoquePadrao("GERAL");
    setCoberturaCritica(7);
    setCoberturaAtencao(15);
    setCoberturaExcesso(90);
    setCoberturaCompra(30);
    setCadastroAberto(false);
    router.refresh();
  }

  function abrirEdicao(empresa: EmpresaRow) {
    setEmpresaParaEditar(empresa);
    setEditCnpj(formatarCnpj(empresa.cnpj));
    setEditRazao(empresa.razaoSocial);
    setEditCodigo(empresa.empresaCodigo);
    setEditBaseUrl(empresa.sysproBaseUrl || "http://localhost:8080");
    setEditUseIis(empresa.sysproUseIis ? "true" : "false");
    setEditToken("");
    setRemoverToken(false);
    setEditAtiva(empresa.ativa);
    setEditCoberturaCritica(empresa.coberturaCriticaDias);
    setEditCoberturaAtencao(empresa.coberturaAtencaoDias);
    setEditCoberturaExcesso(empresa.coberturaExcessoDias);
    setEditCoberturaCompra(empresa.coberturaCompraDias);
    setEditGrupoEstoque(empresa.grupoEstoquePadrao || "GERAL");
  }

  async function salvarEdicao() {
    if (!empresaParaEditar) return;
    const limpoCnpj = editCnpj.replace(/\D/g, "");
    if (limpoCnpj.length !== 14 || !editRazao.trim() || !editCodigo.trim()) {
      toast.error("Preencha CNPJ válido, Razão Social e Código Syspro");
      return;
    }
    if (!limitesCoberturaValidos(editCoberturaCritica, editCoberturaAtencao, editCoberturaExcesso, editCoberturaCompra)) {
      toast.error("Revise os limites: crítico < atenção < excesso, entre 1 e 365 dias.");
      return;
    }
    if (salvandoEdicao) return;
    setSalvandoEdicao(true);
    const res = await executarMutacaoAdministrativa("/api/empresas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: empresaParaEditar.id,
        cnpj: limpoCnpj,
        razaoSocial: editRazao.trim(),
        empresaCodigo: editCodigo.trim(),
        sysproBaseUrl: editBaseUrl.trim(),
        sysproUseIis: editUseIis === "true",
        ...(removerToken ? { sysproToken: "" } : editToken.trim() ? { sysproToken: editToken.trim() } : {}),
        ativa: editAtiva,
        coberturaCriticaDias: editCoberturaCritica,
        coberturaAtencaoDias: editCoberturaAtencao,
        coberturaExcessoDias: editCoberturaExcesso,
        coberturaCompraDias: editCoberturaCompra,
        grupoEstoquePadrao: editGrupoEstoque.trim() || "GERAL",
      }),
    });
    setSalvandoEdicao(false);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao salvar alterações da empresa");
      return;
    }
    setResultadoTestePorEmpresa({});
    toast.success("Empresa atualizada com sucesso!");
    setEmpresaParaEditar(null);
    setEditToken("");
    setRemoverToken(false);
    router.refresh();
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
    <div className="space-y-6">
      {/* Resumo Corporativo Multi-Empresa */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button className="min-h-11" onClick={() => setCadastroAberto(true)}><Plus className="size-4" /> Nova empresa</Button>
      </div>
      <MetricsStrip itens={[
        { rotulo: "Servidores cadastrados", valor: String(servidores.length) },
        { rotulo: "Empresas cadastradas", valor: String(empresas.length) },
        { rotulo: "Ativas", valor: String(empresas.filter(e => e.ativa).length) },
        { rotulo: "Inativas", valor: String(empresas.filter(e => !e.ativa).length) },
      ]} />
      <Drawer aberto={cadastroAberto} onOpenChange={open => { if (!adicionando) { setCadastroAberto(open); if (!open) setToken(""); } }} titulo="Nova empresa" largura="640px" meta="Identificação, integração e estoque">
        <div className="space-y-4 p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="cnpjNovo" className="text-xs font-semibold">
                CNPJ
              </Label>
              <Input
                id="cnpjNovo"
                value={cnpj}
                onChange={(e) => setCnpj(formatarCnpj(e.target.value))}
                placeholder="00.000.000/0000-00"
                className="text-base sm:text-sm font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="razaoNova" className="text-xs font-semibold">
                Razão Social / Nome Fantasia
              </Label>
              <Input
                id="razaoNova"
                value={razao}
                onChange={(e) => setRazao(e.target.value)}
                placeholder="Ex: Matriz Distribuidora"
                className="text-base sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="codigoNovo" className="text-xs font-semibold">
                Cód. Syspro (empresa_codigo)
              </Label>
              <Input
                id="codigoNovo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Ex: 1 ou 2"
                className="text-base sm:text-sm font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="urlNova" className="text-xs font-semibold">
                URL da API Syspro
              </Label>
              <Input
                id="urlNova"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://localhost:8080"
                className="text-base sm:text-sm font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Modo IIS</Label>
              <Select value={useIis} onValueChange={setUseIis}>
                <SelectTrigger className="text-base sm:text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="false">Sem IIS (/api/exporta)</SelectItem>
                  <SelectItem value="true">Com IIS (/sysproserverisapi.dll)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tokenNovo" className="text-xs font-semibold">
                Token da API Syspro
              </Label>
              <Input
                id="tokenNovo"
                type="password"
                autoComplete="new-password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Bearer exigido pelo SysproServer (deixe vazio se não usar)"
                className="text-base sm:text-sm font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                O token é do servidor Syspro: vale para todas as filiais cadastradas com a mesma URL.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-linha pt-4">
            <div className="mb-3">
              <p className="text-xs font-semibold text-foreground">Parâmetros de cobertura</p>
              <p className="text-[11px] text-muted-foreground">
                Limites usados nas análises de estoque e como alvo inicial de compras.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 ">
              <CampoDias id="criticoNovo" rotulo="Crítico abaixo de" valor={coberturaCritica} onChange={setCoberturaCritica} />
              <CampoDias id="atencaoNovo" rotulo="Atenção abaixo de" valor={coberturaAtencao} onChange={setCoberturaAtencao} />
              <CampoDias id="excessoNovo" rotulo="Excesso acima de" valor={coberturaExcesso} onChange={setCoberturaExcesso} />
              <CampoDias id="compraNovo" rotulo="Alvo inicial de compras" valor={coberturaCompra} onChange={setCoberturaCompra} />
            </div>

            <div className="mt-3 space-y-2">
              <Label htmlFor="grupoEstoquePadrao" className="text-xs font-semibold">
                Grupo(s) de estoque
              </Label>
              <Input
                id="grupoEstoquePadrao"
                value={grupoEstoquePadrao}
                onChange={(e) => setGrupoEstoquePadrao(e.target.value.toUpperCase())}
                placeholder="GERAL  ou  GERAL (1);GERAL (2)"
                className="text-base sm:text-sm font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                Define quais grupos do Kardex entram no saldo. Use só o grupo para somar
                todos os depósitos dele (<span className="font-mono">GERAL</span>) ou informe
                o depósito (<span className="font-mono">GERAL (2)</span>). Para mais de um,
                separe com <span className="font-mono">;</span> — ex.:{" "}
                <span className="font-mono">GERAL (1);GERAL (2)</span>.
              </p>
            </div>
          </div>

          <Button
            onClick={adicionarEmpresa}
            disabled={adicionando}
            className="min-h-11 w-full gap-1.5"
          >
            <Plus className="size-4" />
            {adicionando ? "Cadastrando..." : "Cadastrar Empresa"}
          </Button>

        </div>
      </Drawer>


      <section aria-labelledby="servidores-title" className="min-w-0 space-y-2">
        <h2 id="servidores-title" className="titulo-secao">Servidores Syspro</h2>
        <p className="text-xs text-muted-foreground">Inventário por endereço e modo de integração. O teste por filial continua individual até validar a equivalência das credenciais.</p>
        <ul className="divide-y divide-linha">
          {servidores.map(({chave,empresas: filiais}) => (
            <li key={chave} className="flex flex-wrap items-start justify-between gap-2 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-all text-sm font-medium">{filiais[0].sysproBaseUrl || "Endereço não informado"}</p>
                <p className="text-xs text-muted-foreground">{filiais[0].sysproUseIis ? "IIS" : "Direto"} · {filiais.length} {filiais.length === 1 ? "empresa" : "empresas"} · {filiais.filter(f => f.ativa).length} ativas</p>
              </div>
              <Button variant="ghost" className="min-h-11" onClick={() => {
                setBusca(filiais[0].razaoSocial);
                setStatusFiltro("todas");
                document.getElementById("busca-empresa")?.focus();
              }}>Localizar filial</Button>
            </li>
          ))}
        </ul>
      </section>

      {/* Lista de Empresas e Diagnóstico de Conexão */}
      <Card className="border-0 shadow-none min-w-0">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Empresas e integrações
              </CardTitle>
              <CardDescription className="text-xs">
                {filtradas.length} de {empresas.length} empresas. O diagnóstico é pontual, não monitoramento contínuo.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-wrap items-end gap-3 px-3 pb-3">
            <div className="min-w-0 flex-1 basis-48 space-y-1"><Label htmlFor="busca-empresa">Buscar empresa</Label><Input id="busca-empresa" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, CNPJ ou código" /></div>
            <div className="space-y-1"><Label htmlFor="status-empresa">Situação cadastral</Label><select id="status-empresa" className="min-h-11 rounded-md border bg-background px-3 text-sm" value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)}><option value="todas">Todas</option><option value="ativas">Ativas</option><option value="inativas">Inativas</option></select></div>
          </div>
          <div className="min-w-0 overflow-x-auto" tabIndex={0} role="region" aria-label="Tabela de empresas">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-y border-border/80 bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="px-4 py-3">Empresa / Razão Social</th>
                  <th className="px-4 py-3">CNPJ</th>
                  <th className="px-4 py-3">Cód. Syspro</th>
                  <th className="px-4 py-3">Servidor Syspro (URL)</th>
                  <th className="px-4 py-3">Modo</th>
                  <th className="px-4 py-3">Cobertura</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtradas.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted-foreground">
                      {empresas.length ? "Nenhuma empresa corresponde aos filtros." : "Nenhuma empresa cadastrada."}
                    </td>
                  </tr>
                ) : (
                  filtradas.map((empresa) => {
                    const teste = resultadoTestePorEmpresa[empresa.id];
                    const isTestando = empresaTestandoId === empresa.id;

                    return (
                      <tr key={empresa.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {empresa.razaoSocial}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">
                          {formatarCnpj(empresa.cnpj)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-foreground">
                          {empresa.empresaCodigo}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground truncate max-w-[200px]" title={empresa.sysproBaseUrl}>
                          {empresa.sysproBaseUrl || "http://localhost:8080"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-[11px] font-mono">
                            {empresa.sysproUseIis ? "IIS" : "Direto"}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted-foreground">
                          {empresa.coberturaCriticaDias}/{empresa.coberturaAtencaoDias}/{empresa.coberturaExcessoDias} dias
                          <span className="block">Compra: {empresa.coberturaCompraDias} dias</span>
                          <span className="block" title="Grupos de estoque desta empresa (só dela)">
                            Estoque: {empresa.grupoEstoquePadrao || "GERAL"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => alternarAtiva(empresa)}
                            className="cursor-pointer transition-opacity hover:opacity-80"
                            title="Clique para ativar/desativar"
                          >
                            {empresa.ativa ? (
                              <Badge className="bg-positivo/10 text-positivo border-transparent text-xs">
                                Ativa
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[11px]">
                                Inativa
                              </Badge>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Botão de Testar Conexão Desta Empresa */}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                testarConexaoEmpresa({
                                  id: empresa.id,

                                })
                              }
                              disabled={empresaTestandoId !== null}
                              className="h-11 sm:h-8 px-2 text-xs font-medium gap-1"
                              title="Testar Conexão do Servidor Syspro desta Empresa"
                            >
                              <Activity className={`size-3.5 ${isTestando ? "animate-spin text-primary" : "text-muted-foreground"}`} />
                              <span>{isTestando ? "Testando..." : "Testar"}</span>
                            </Button>

                            {/* Botão Editar */}
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => abrirEdicao(empresa)}
                              className="size-11 sm:size-8 text-muted-foreground hover:text-foreground"
                              title="Editar Configurações da Empresa"
                            >
                              <Edit2 className="size-3.5" />
                            </Button>

                            {/* Botão Excluir */}
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setEmpresaParaExcluir(empresa)}
                              className="size-11 sm:size-8 text-muted-foreground hover:text-destructive"
                              title="Excluir Empresa"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>

                          {/* Feedback de Teste em Linha */}
                          {!teste && <p className="mt-1 text-xs text-muted-foreground">Não testada nesta sessão</p>}
                          {teste && (
                            <div className="mt-1 text-[11px] font-mono text-right">
                              {teste.ok ? (
                                <span className="text-positivo font-semibold">
                                  Conexão confirmada {teste.latencyMs !== undefined ? `(${teste.latencyMs} ms)` : ""}
                                </span>
                              ) : (
                                <span className="text-destructive font-semibold" title={teste.error}>
                                  {teste.error || "Falha no teste"} {teste.status ? `(HTTP ${teste.status})` : ""}
                                </span>
                              )}
                              {teste.verificadoEm && <p className="text-muted-foreground">{new Date(teste.verificadoEm).toLocaleTimeString("pt-BR")}</p>}
                              {teste.sugestao && <p className="max-w-64 whitespace-normal text-muted-foreground">{teste.sugestao}</p>}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog de Edição de Empresa & Conexão */}
      <Dialog open={Boolean(empresaParaEditar)} onOpenChange={(open) => { if (!open && !salvandoEdicao) { setEmpresaParaEditar(null); setEditToken(""); setRemoverToken(false); } }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Editar Empresa & Conexão Syspro
            </DialogTitle>
            <DialogDescription className="text-xs">
              Altere os dados cadastrais e as configurações de conexão desta empresa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">CNPJ</Label>
              <Input
                value={editCnpj}
                onChange={(e) => setEditCnpj(formatarCnpj(e.target.value))}
                className="text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Razão Social</Label>
              <Input
                value={editRazao}
                onChange={(e) => setEditRazao(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Código Syspro (empresa_codigo)</Label>
              <Input
                value={editCodigo}
                onChange={(e) => setEditCodigo(e.target.value)}
                className="text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">URL da API Syspro</Label>
              <Input
                value={editBaseUrl}
                onChange={(e) => setEditBaseUrl(e.target.value)}
                placeholder="http://localhost:8080"
                className="text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Modo de Rota (IIS)</Label>
              <Select value={editUseIis} onValueChange={setEditUseIis}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="false">Sem IIS (/api/exporta/produto/venda)</SelectItem>
                  <SelectItem value="true">Com IIS (/sysproserverisapi.dll/...)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="editToken" className="text-xs font-semibold">Token da API Syspro</Label>
              <p className="text-xs text-muted-foreground">{empresaParaEditar?.tokenConfigurado ? "Credencial configurada. O valor armazenado não é exibido." : "Nenhuma credencial configurada."}</p>
              <Input id="editToken" type="password" autoComplete="new-password" value={editToken} disabled={removerToken}
                onChange={(e) => setEditToken(e.target.value)} placeholder="Novo token (opcional)" className="text-base sm:text-sm font-mono" />
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={removerToken} onChange={(e) => { setRemoverToken(e.target.checked); setEditToken(""); }} className="size-4 accent-primary" /> Remover credencial do servidor</label>
              <p className="text-xs text-muted-foreground">Deixe o campo vazio para manter a credencial do servidor atual. Ao mudar de servidor, a credencial anterior não será transferida. Substituir ou remover o token afeta todas as filiais do servidor de destino.</p>
            </div>
            <div className="space-y-3 border-t border-linha pt-4">
              <p className="mb-3 text-xs font-semibold text-foreground">Parâmetros de cobertura</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <CampoDias id="criticoEditar" rotulo="Crítico abaixo de" valor={editCoberturaCritica} onChange={setEditCoberturaCritica} />
                <CampoDias id="atencaoEditar" rotulo="Atenção abaixo de" valor={editCoberturaAtencao} onChange={setEditCoberturaAtencao} />
                <CampoDias id="excessoEditar" rotulo="Excesso acima de" valor={editCoberturaExcesso} onChange={setEditCoberturaExcesso} />
                <CampoDias id="compraEditar" rotulo="Alvo inicial de compras" valor={editCoberturaCompra} onChange={setEditCoberturaCompra} />
              </div>

              <div className="mt-3 space-y-2">
                <Label htmlFor="grupoEstoqueEditar" className="text-xs font-semibold">
                  Grupo(s) de estoque
                </Label>
                <Input
                  id="grupoEstoqueEditar"
                  value={editGrupoEstoque}
                  onChange={(e) => setEditGrupoEstoque(e.target.value.toUpperCase())}
                  placeholder="GERAL  ou  GERAL (1);GERAL (2)"
                  className="text-xs font-mono"
                />
                <p className="text-[11px] text-muted-foreground">
                  Vale só para esta empresa. Só o grupo (<span className="font-mono">GERAL</span>) soma
                  todos os depósitos; com o código (<span className="font-mono">GERAL (2)</span>) usa
                  apenas aquele depósito. Para mais de um, separe com{" "}
                  <span className="font-mono">;</span>.
                </p>
              </div>

              <p className="mt-2 text-[11px] text-muted-foreground">
                Ordem obrigatória: crítico &lt; atenção &lt; excesso. Valores entre 1 e 365 dias.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="editAtiva"
                checked={editAtiva}
                onChange={(e) => setEditAtiva(e.target.checked)}
                className="rounded border-border text-primary size-4 cursor-pointer"
              />
              <Label htmlFor="editAtiva" className="text-xs font-semibold cursor-pointer">
                Empresa Ativa
              </Label>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEmpresaParaEditar(null)}
              disabled={salvandoEdicao}
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={salvarEdicao}
              disabled={salvandoEdicao}
              className="gap-1.5"
            >
              <Save className="size-3.5" />
              {salvandoEdicao ? "Salvando..." : "Salvar Alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
          min={1}
          max={365}
          value={valor}
          onChange={(evento) => onChange(Number(evento.target.value))}
          className="pr-12 font-mono text-xs"
        />
        <span className="pointer-events-none absolute right-3 top-2.5 text-[11px] text-muted-foreground">dias</span>
      </div>
    </div>
  );
}
