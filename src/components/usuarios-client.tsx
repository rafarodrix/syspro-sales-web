"use client";

import { useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Users,
  Search,
  X,
  Plus,
  Trash2,
  Edit2,
  Crown,
  Briefcase,
  UserCheck,
} from "lucide-react";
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
              <span className="block text-[11px] leading-snug text-muted-foreground">{perfil.descricao}</span>
            </span>
          </label>
        );
      })}
      <p className="text-[11px] text-muted-foreground sm:col-span-2">
        É possível combinar perfis. Administrador já inclui todos os acessos e fica exclusivo.
      </p>
    </fieldset>
  );
}

export function UsuariosClient({ usuarios, empresas }: Props) {
  const router = useRouter();
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [busca, setBusca] = useState("");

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

  async function liberarEmpresa(userId: string, empresaId: string) {
    const res = await executarMutacaoAdministrativa("/api/usuarios/liberar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, empresaId }),
    });
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao liberar empresa");
      return;
    }
    toast.success("Empresa liberada para o usuário");
    router.refresh();
  }

  async function removerEmpresa(userId: string, empresaId: string) {
    const res = await executarMutacaoAdministrativa("/api/usuarios/liberar", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, empresaId }),
    });
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao remover empresa");
      return;
    }
    toast.success("Acesso à empresa revogado");
    router.refresh();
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

  const totaisPorPerfil = useMemo(() => Object.fromEntries(
    PERFIS_ORDENADOS.map((perfil) => [
      perfil.id,
      usuarios.filter((u) => obterPerfisAcesso(u.role).includes(perfil.id)).length,
    ]),
  ) as Record<PerfilAcesso, number>, [usuarios]);

  return (
    <div className="space-y-6">
      {/* Resumo de Usuários e Permissões */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button className="min-h-11" onClick={abrirCadastro}><Plus className="size-4" /> Novo usuário</Button>
      </div>
      <MetricsStrip itens={[{ rotulo: "Usuários cadastrados", valor: String(usuarios.length) }, ...PERFIS_ORDENADOS.map(perfil => ({ rotulo: perfil.nome, valor: String(totaisPorPerfil[perfil.id]) }))]} />
      <p className="text-xs text-muted-foreground">Um usuário pode possuir mais de um perfil.</p>
      <Drawer aberto={cadastroAberto} onOpenChange={open => { if (!open) fecharCadastro(); }} titulo={usuarioParaEditar ? "Editar usuário" : "Novo usuário"} largura="640px" meta="Identificação e perfis de acesso">
        <form onSubmit={salvarUsuario} aria-busy={salvando} className="space-y-5 p-4 sm:p-6">
          <fieldset disabled={salvando} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="nome">Nome completo</Label><Input id="nome" required value={name} onChange={e => setName(e.target.value)} autoComplete="off" /></div>
            <div className="space-y-2"><Label htmlFor="email">E-mail de acesso</Label><Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="senha">{usuarioParaEditar ? "Nova senha (opcional)" : "Senha inicial"}</Label><Input id="senha" type="password" minLength={12} required={!usuarioParaEditar} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /><p className="text-xs text-muted-foreground">{usuarioParaEditar ? "Deixe em branco para manter a senha atual." : "Mínimo de 12 caracteres."}</p></div>
            <div className="sm:col-span-2"><SeletorPerfis value={roles} onChange={setRoles} idPrefix="usuario-perfil" /></div>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-4"><Button type="button" variant="outline" disabled={salvando} onClick={fecharCadastro}>Cancelar</Button><Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar usuário"}</Button></div>
        </form>
      </Drawer>


      {/* Tabela de Usuários */}
      <Card className="border-0 shadow-none min-w-0">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="size-5 text-primary" />
                <CardTitle className="text-lg font-bold">
                  Usuários e Permissões
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                {usuarios.length} usuário(s) cadastrado(s). Gerencie perfis, empresas e credenciais.
              </CardDescription>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Pesquisar por nome, e-mail, perfil..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="h-11 sm:h-9 w-full rounded-md border bg-background pl-8 pr-8 text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-primary"
              />
              {busca && (
                <button
                  onClick={() => setBusca("")}
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="min-w-0 overflow-x-auto rounded-md border-y border-linha" tabIndex={0} role="region" aria-label="Tabela de usuários">
            <table className="w-full min-w-[560px] text-xs">
              <thead>
                <tr className="border-b bg-muted/40 text-left font-bold text-muted-foreground">
                  <th className="p-3">Usuário</th>
                  <th className="p-3">Perfil de Acesso</th>
                  <th className="p-3">Empresas Liberadas</th>
                  <th className="p-3 text-right">Liberar Empresa</th>
                  <th className="p-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted-foreground">
                      Nenhum usuário encontrado.
                    </td>
                  </tr>
                ) : (
                  usuariosFiltrados.map((u) => {
                    const perfis = obterPerfisAcesso(u.role);
                    const isAdmin = perfis.includes("admin");
                    const empresasDisponiveis = empresas.filter(
                      (e) => !u.empresas.some((ue) => ue.empresaId === e.id),
                    );

                    return (
                      <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="p-3">
                          <div className="font-semibold text-foreground text-sm">
                            {u.name}
                          </div>
                          <div className="font-mono text-muted-foreground text-xs">
                            {u.email}
                          </div>
                        </td>

                        <td className="p-3">
                          <div className="flex flex-wrap gap-1.5">
                            {perfis.length > 0 ? perfis.map((perfilId) => {
                              const perfil = PERFIS_ORDENADOS.find((item) => item.id === perfilId);
                              return (
                                <Badge
                                  key={perfilId}
                                  variant={perfilId === "admin" ? "default" : "outline"}
                                  className="gap-1 text-[11px] font-bold"
                                >
                                  {perfilId === "admin" ? <Crown className="size-3" /> :
                                    perfilId === "gerente" || perfilId === "supervisor" ? <Briefcase className="size-3" /> :
                                      <UserCheck className="size-3" />}
                                  {perfil?.nome ?? perfilId}
                                </Badge>
                              );
                            }) : <Badge variant="destructive">Perfil inválido</Badge>}
                          </div>
                        </td>

                        <td className="p-3">
                          {isAdmin ? (
                            <span className="text-muted-foreground italic">
                              Acesso irrestrito a todas as empresas ativas.
                            </span>
                          ) : u.empresas.length === 0 ? (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Nenhum CNPJ liberado (sem acesso a dados).
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {u.empresas.map((e) => (
                                <Badge
                                  key={e.empresaId}
                                  variant="outline"
                                  className="gap-1 bg-background text-[11px] font-medium"
                                >
                                  <span>{e.razaoSocial}</span>
                                  <button
                                    onClick={() => removerEmpresa(u.id, e.empresaId)}
                                    className="ml-1 text-muted-foreground hover:text-destructive"
                                    title={`Remover acesso a ${e.razaoSocial}`}
                                  >
                                    <X className="size-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="p-3 text-right">
                          {!isAdmin && (
                            <div className="flex justify-end">
                              <div className="w-44">
                                <Select
                                  onValueChange={(empresaId) =>
                                    liberarEmpresa(u.id, empresaId)
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="+ Liberar CNPJ" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {empresasDisponiveis.length === 0 ? (
                                      <div className="p-2 text-center text-xs text-muted-foreground">
                                        Todas as empresas liberadas
                                      </div>
                                    ) : (
                                      empresasDisponiveis.map((e) => (
                                        <SelectItem key={e.id} value={e.id}>
                                          {e.razaoSocial} ({e.cnpj})
                                        </SelectItem>
                                      ))
                                    )}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => abrirEdicao(u)}
                              className="h-8 gap-1 text-xs"
                              title="Editar dados e perfil do usuário"
                            >
                              <Edit2 className="size-3" />
                              Editar
                            </Button>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              onClick={() => setUsuarioParaExcluir(u)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Excluir usuário"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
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

      {/* Diálogo de Edição de Usuário */}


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
