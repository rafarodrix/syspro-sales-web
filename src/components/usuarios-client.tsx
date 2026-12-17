"use client";

import { useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, Ellipsis, Building2 } from "lucide-react";
import { executarMutacaoAdministrativa } from "@/lib/admin-request";
import { Drawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { ReportTable } from "@/components/relatorios/report-table";
import { DataFilterBar } from "@/components/data-filter-bar";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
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
import { obterPerfisAcesso, PERFIS_ORDENADOS, type PerfilAcesso } from "@/lib/role-permissions";

interface UsuarioRow {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
  empresas: { empresaId: string; cnpj: string; razaoSocial: string }[];
}

interface EmpresaRow {
  id: string;
  cnpj: string;
  razaoSocial: string;
}

interface Props {
  usuarios: UsuarioRow[];
  empresas: EmpresaRow[];
}

function SeletorPerfis({
  value,
  onChange,
  idPrefix,
}: {
  value: PerfilAcesso[];
  onChange: (perfis: PerfilAcesso[]) => void;
  idPrefix: string;
}) {
  function alternar(perfil: PerfilAcesso) {
    if (perfil === "admin") {
      onChange(["admin"]);
      return;
    }
    const semAdmin = value.filter((item) => item !== "admin");
    const proximo = semAdmin.includes(perfil)
      ? semAdmin.filter((item) => item !== perfil)
      : [...semAdmin, perfil];
    if (proximo.length > 0) onChange(proximo);
  }

  return (
    <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="mb-1 text-xs font-semibold">Perfis de acesso</legend>
      {PERFIS_ORDENADOS.map((perfil) => {
        const selecionado = value.includes(perfil.id);
        return (
          <label
            key={perfil.id}
            htmlFor={`${idPrefix}-${perfil.id}`}
            className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 transition-colors ${
              selecionado ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted/40"
            }`}
          >
            <input
              id={`${idPrefix}-${perfil.id}`}
              type="checkbox"
              checked={selecionado}
              onChange={() => alternar(perfil.id)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span className="min-w-0">
              <span className="block text-xs font-semibold">{perfil.nome}</span>
              
            </span>
          </label>
        );
      })}
      <p className="text-[length:var(--texto-xs)] text-muted-foreground sm:col-span-2">
        Administrador inclui todos os acessos. Os demais perfis podem ser combinados.
      </p>
    </fieldset>
  );
}

export function UsuariosClient({ usuarios, empresas }: Props) {
  const router = useRouter();
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [buscaEmpresa, setBuscaEmpresa] = useState("");
  const [usuarioAcessoId, setUsuarioAcessoId] = useState<string | null>(null);
  const usuarioAcesso = usuarios.find(u => u.id === usuarioAcessoId);
  const acessoEmCurso = useRef(false);
  const [alterandoAcesso, setAlterandoAcesso] = useState(false);

  const [usuarioParaEditar, setUsuarioParaEditar] = useState<UsuarioRow | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<PerfilAcesso[]>(["vendas"]);
  const [salvando, setSalvando] = useState(false);
  const envio = useRef(false);

  // Exclusão
  const [usuarioParaExcluir, setUsuarioParaExcluir] = useState<UsuarioRow | null>(null);

  function abrirCadastro() {
    setUsuarioParaEditar(null);
    setName("");
    setEmail("");
    setPassword("");
    setRoles(["vendas"]);
    setCadastroAberto(true);
  }

  function abrirEdicao(u: UsuarioRow) {
    const perfis = obterPerfisAcesso(u.role);
    if (!perfis.length) {
      toast.error("Este usuário possui um perfil inválido.");
      return;
    }
    setUsuarioParaEditar(u);
    setName(u.name);
    setEmail(u.email);
    setRoles(perfis);
    setPassword("");
    setCadastroAberto(true);
  }

  function fecharCadastro() {
    if (envio.current) return;
    setCadastroAberto(false);
    setPassword("");
    setUsuarioParaEditar(null);
  }

  async function salvarUsuario(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (envio.current) return;
    const editando = usuarioParaEditar !== null;
    if (!name.trim() || !email.trim() || (!editando && !password)) {
      toast.error("Preencha os campos obrigatórios.");
      return;
    }
    if ((!editando || password) && password.length < 12) {
      toast.error("A senha deve ter no mínimo 12 caracteres.");
      return;
    }
    envio.current = true;
    setSalvando(true);
    try {
      const res = await executarMutacaoAdministrativa("/api/usuarios", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(editando ? {id: usuarioParaEditar?.id} : {}), name: name.trim(), email: email.trim(), roles, ...(password ? {password} : {}) }),
      });
      if (!res.ok) { toast.error(res.error ?? "Não foi possível salvar o usuário."); return; }
      toast.success(editando ? "Usuário atualizado." : "Usuário cadastrado.");
      setCadastroAberto(false);
      setPassword("");
      setUsuarioParaEditar(null);
      router.refresh();
    } finally {
      envio.current = false;
      setSalvando(false);
    }
  }

  async function confirmarExclusao() {
    if (!usuarioParaExcluir) return;
    const res = await executarMutacaoAdministrativa(`/api/usuarios?id=${usuarioParaExcluir.id}`, {
      method: "DELETE",
    });
    setUsuarioParaExcluir(null);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao excluir usuário");
      return;
    }
    toast.success("Usuário excluído com sucesso");
    router.refresh();
  }

  async function alterarAcesso(userId: string, empresaId: string, conceder: boolean) {
    if (acessoEmCurso.current) return;
    acessoEmCurso.current = true;
    setAlterandoAcesso(true);
    try {
      const res = await executarMutacaoAdministrativa("/api/usuarios/liberar", {
        method: conceder ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, empresaId }),
      });
      if (!res.ok) { toast.error(res.error ?? "Não foi possível alterar o acesso."); return; }
      toast.success(conceder ? "Acesso concedido." : "Acesso revogado.");
      router.refresh();
    } finally { acessoEmCurso.current = false; setAlterandoAcesso(false); }
  }

  const usuariosFiltrados = useMemo(() => {
    if (!busca.trim()) return usuarios;
    const termo = busca.toLowerCase().trim();
    return usuarios.filter(
      (u) =>
        u.name.toLowerCase().includes(termo) ||
        u.email.toLowerCase().includes(termo) ||
        obterPerfisAcesso(u.role).some((id) => {
          const perfil = PERFIS_ORDENADOS.find((item) => item.id === id);
          return id.includes(termo) || perfil?.nome.toLowerCase().includes(termo);
        }) ||
        u.empresas.some((e) =>
          e.razaoSocial.toLowerCase().includes(termo) || e.cnpj.includes(termo)
        ),
    );
  }, [usuarios, busca]);

  return (
    <div className="min-w-0 space-y-4">
      <Drawer aberto={cadastroAberto} onOpenChange={open => { if (!open) fecharCadastro(); }} titulo={usuarioParaEditar ? "Editar usuário" : "Novo usuário"} largura="640px" meta="Identificação e perfis de acesso">
        <form onSubmit={salvarUsuario} aria-busy={salvando} className="min-w-0 space-y-6 p-4 sm:p-6">
          <fieldset disabled={salvando} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="nome">Nome completo</Label><Input id="nome" required value={name} onChange={e => setName(e.target.value)} autoComplete="off" /></div>
            <div className="space-y-2"><Label htmlFor="email">E-mail de acesso</Label><Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="senha">{usuarioParaEditar ? "Nova senha (opcional)" : "Senha inicial"}</Label><Input id="senha" type="password" minLength={12} required={!usuarioParaEditar} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /><p className="text-xs text-muted-foreground">{usuarioParaEditar ? "Deixe em branco para manter a senha atual." : "Mínimo de 12 caracteres."}</p></div>
            <div className="sm:col-span-2"><SeletorPerfis value={roles} onChange={setRoles} idPrefix="usuario-perfil" /></div>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-4"><Button type="button" variant="outline" disabled={salvando} onClick={fecharCadastro}>Cancelar</Button><Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar usuário"}</Button></div>
        </form>
      </Drawer>


      <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Nome, e-mail, perfil ou empresa" temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => setBusca("")}>
        <Button type="button" className="min-h-11 sm:min-h-9" onClick={abrirCadastro}><Plus className="size-4" /> Novo usuário</Button>
      </DataFilterBar>
      <ReportTable
        label="usuários"
        preferenceId="admin-usuarios"
        data={usuariosFiltrados}
        rowKey={u => u.id}
        showExport={false}
        ordenacaoInicial={{ id: "usuario", descending: false }}
        columns={[
          { id: "usuario", header: "Usuário", kind: "name", value: u => u.name, cell: u => <div className="min-w-0"><span className="block font-medium">{u.name}</span><span className="block break-all text-xs text-muted-foreground">{u.email}</span></div> },
          { id: "perfil", header: "Perfis", kind: "name", value: u => obterPerfisAcesso(u.role).map(id => PERFIS_ORDENADOS.find(p => p.id === id)?.nome ?? id).join(", "), cell: u => <span className="text-xs">{obterPerfisAcesso(u.role).map(id => PERFIS_ORDENADOS.find(p => p.id === id)?.nome ?? id).join(", ") || "Perfil inválido"}</span> },
          { id: "empresas", header: "Empresas", kind: "number", value: u => u.empresas.length, cell: u => <span className={u.empresas.length === 0 && !obterPerfisAcesso(u.role).includes("admin") ? "text-atencao" : ""}>{obterPerfisAcesso(u.role).includes("admin") ? "Todas" : u.empresas.length ? `${u.empresas.length} vinculada(s)` : "Sem acesso"}</span> },
          { id: "acoes", header: "Ações", cell: u => <div className="flex justify-end"><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-11 sm:size-9" aria-label={`Ações de ${u.name}`}><Ellipsis /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-48"><DropdownMenuItem onSelect={() => abrirEdicao(u)}><Edit2 />Editar</DropdownMenuItem>{!obterPerfisAcesso(u.role).includes("admin") && <DropdownMenuItem onSelect={() => { setBuscaEmpresa(""); setUsuarioAcessoId(u.id); }}><Building2 />Acesso às empresas</DropdownMenuItem>}<DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onSelect={() => setUsuarioParaExcluir(u)}><Trash2 />Excluir</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div> },
        ]}
      />
      <Drawer aberto={Boolean(usuarioAcesso)} onOpenChange={open => { if (!open && !acessoEmCurso.current) setUsuarioAcessoId(null); }} titulo="Acesso às empresas" meta={usuarioAcesso?.name} largura="520px">
        {usuarioAcesso && <div className="space-y-3 p-4 sm:p-6">
          <DataFilterBar busca={buscaEmpresa} onBuscaChange={setBuscaEmpresa} placeholder="Pesquisar empresa ou CNPJ"><span className="text-xs text-muted-foreground">{usuarioAcesso.empresas.length} vinculada(s)</span></DataFilterBar>
          <div className="divide-y divide-linha">
            {empresas.filter(e => `${e.razaoSocial} ${e.cnpj}`.toLowerCase().includes(buscaEmpresa.trim().toLowerCase())).map(e => {
              const vinculado = usuarioAcesso.empresas.some(ue => ue.empresaId === e.id);
              return <label key={e.id} className="flex min-h-12 items-center gap-3 py-2"><input type="checkbox" className="size-4 accent-primary" checked={vinculado} disabled={alterandoAcesso} onChange={() => void alterarAcesso(usuarioAcesso.id, e.id, !vinculado)} /><span className="min-w-0"><span className="block text-sm font-medium">{e.razaoSocial}</span><span className="block text-xs text-muted-foreground">{e.cnpj}</span></span></label>;
            })}
          </div>
          <p className="text-xs text-muted-foreground">Alterações de acesso encerram as sessões do usuário.</p>
        </div>}
      </Drawer>

      {/* Diálogo de Confirmação de Exclusão */}
      <Dialog
        open={Boolean(usuarioParaExcluir)}
        onOpenChange={(open) => !open && setUsuarioParaExcluir(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão de Usuário</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir o usuário{" "}
              <strong>{usuarioParaExcluir?.name}</strong> ({usuarioParaExcluir?.email})?
              Esta ação revogará todo o acesso dele ao sistema e removerá seus vínculos de empresas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setUsuarioParaExcluir(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmarExclusao}
            >
              Excluir Usuário
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
