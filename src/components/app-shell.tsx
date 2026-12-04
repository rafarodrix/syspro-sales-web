"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  ShoppingBasket,
  Truck,
  BanknoteArrowDown,
  BanknoteArrowUp,
  PackageSearch,
  Factory,
  BarChart3,
  UserCog,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { EmpresaNavSelect } from "@/components/empresa-nav-select";
import { ThemeToggle } from "@/components/theme-toggle";
import { AlterarSenhaDialog } from "@/components/alterar-senha-dialog";
import { LogOutButton } from "@/components/logout-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/command-palette";
import { relatoriosVendas } from "@/lib/navigation";
import { nomesPerfis, temPermissao } from "@/lib/role-permissions";

interface Empresa {
  id: string;
  cnpj: string;
  razaoSocial: string;
}

interface AppShellProps {
  userName: string;
  userRole: string;
  empresas: Empresa[];
  empresaSelecionada?: string;
  children: React.ReactNode;
}

const relatoriosSubLinks = relatoriosVendas;

function extrairIniciais(nome: string): string {
  if (!nome) return "US";
  const partes = nome.trim().split(" ").filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function AppShell({
  userName,
  userRole,
  empresas,
  empresaSelecionada,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const abaAtiva = searchParams.get("aba") || "curva-abc";

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [relatoriosOpen, setRelatoriosOpen] = useState(true);
  const fecharMenuRef = useRef<HTMLButtonElement>(null);
  const abrirMenuRef = useRef<HTMLButtonElement>(null);

  // Carregar preferência salva
  useEffect(() => {
    const saved = localStorage.getItem("syspro_sidebar_collapsed");
    if (saved === null) return;
    const frame = requestAnimationFrame(() => setCollapsed(saved === "true"));
    return () => cancelAnimationFrame(frame);
  }, []);

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("syspro_sidebar_collapsed", String(next));
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fecharMenuRef.current?.focus();
    const fecharComEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", fecharComEscape);
    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", fecharComEscape);
      abrirMenuRef.current?.focus();
    };
  }, [mobileOpen]);

  // Determinar breadcrumb da página atual
  const breadcrumb = useMemo(() => {
    if (pathname.startsWith("/dashboard")) return { secao: "Visão Geral", pagina: "Dashboard Executivo" };
    if (pathname.startsWith("/vendas")) return { secao: "Comercial", pagina: "Consulta de Vendas" };
    if (pathname.startsWith("/estoque")) return { secao: "Estoque", pagina: "Movimentações / Kardex" };
    if (pathname.startsWith("/relatorios/compras")) {
      return { secao: "Relatórios / Compras", pagina: "Análise de Compras" };
    }
    if (pathname.startsWith("/relatorios/entregas") || pathname.startsWith("/relatorios/pedidos")) {
      return { secao: "Relatórios / Entrega", pagina: "Análise de Entrega" };
    }
    if (pathname.startsWith("/relatorios")) {
      const relatorio = relatoriosSubLinks.find((r) => r.id === abaAtiva);
      return { secao: "Relatórios", pagina: relatorio ? relatorio.label : "Central de Relatórios" };
    }
    if (pathname.startsWith("/usuarios")) return { secao: "Administração", pagina: "Gestão de Usuários" };
    if (pathname.startsWith("/configuracoes")) return { secao: "Administração", pagina: "Configurações da API" };
    if (pathname.startsWith("/producao")) return { secao: "Geral", pagina: "Produção" };
    return { secao: "Syspro ERP", pagina: "Visão Geral" };
  }, [pathname, abaAtiva]);

  const podeVerDashboard = temPermissao(userRole, "dashboard:visualizar");
  const podeVerVendas = temPermissao(userRole, "vendas:visualizar");
  const podeVerRelatorios = temPermissao(userRole, "relatorios:visualizar");
  const podeVerEstoque = temPermissao(userRole, "estoque:visualizar");
  const podeVerCompras = temPermissao(userRole, "compras:visualizar");
  const podeVerEntregas = temPermissao(userRole, "entregas:visualizar");
  const podeVerAlgumRelatorio = podeVerRelatorios || podeVerCompras || podeVerEntregas;
  const podeVerAdmin = temPermissao(userRole, "usuarios:gerenciar");
  const perfilLabel = nomesPerfis(userRole) || "Sem perfil";
  const destinoRelatorios = podeVerRelatorios
    ? "/relatorios"
    : podeVerCompras
      ? "/relatorios/compras"
      : "/relatorios/entregas";
  const destinoInicial = podeVerDashboard
    ? "/dashboard"
    : podeVerVendas
      ? "/vendas"
      : podeVerEstoque
        ? "/estoque"
        : destinoRelatorios;

  function criarLinkComEmpresa(hrefBase: string) {
    const [path, query] = hrefBase.split("?");
    const params = new URLSearchParams(query || "");

    if (empresaSelecionada) {
      params.set("empresa", empresaSelecionada);
    }

    // Dentro da central de relatórios, carrega o período consultado para o
    // próximo relatório. Ao entrar em /relatorios vindo de outra área, esses
    // parâmetros não existem e o servidor usa o mês atual como padrão.
    if (pathname.startsWith("/relatorios") && path === "/relatorios") {
      const periodoInicial = searchParams.get("periodoInicial");
      const periodoFinal = searchParams.get("periodoFinal");
      const comparacao = searchParams.get("comparacao");
      const comparacaoInicial = searchParams.get("comparacaoInicial");
      const comparacaoFinal = searchParams.get("comparacaoFinal");
      if (periodoInicial && periodoFinal) {
        params.set("periodoInicial", periodoInicial);
        params.set("periodoFinal", periodoFinal);
      }
      if (comparacao) {
        params.set("comparacao", comparacao);
      }
      if (comparacao === "personalizado" && comparacaoInicial && comparacaoFinal) {
        params.set("comparacaoInicial", comparacaoInicial);
        params.set("comparacaoFinal", comparacaoFinal);
      }
    }

    const queryString = params.toString();
    return queryString ? `${path}?${queryString}` : path;
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      {/* ========================================================= */}
      {/* 1. SIDEBAR DESKTOP RETRÁTIL (Fixa na Viewport com Scroll Interno) */}
      {/* ========================================================= */}
      <aside
        className={`hidden lg:flex flex-col h-full border-r border-border/60 bg-[var(--superficie-baixa)] transition-all duration-150 ease-out select-none shrink-0 ${
          collapsed ? "w-[70px]" : "w-64"
        }`}
      >
        {/* Topo da Sidebar: Logo Oficial Trilink com Tag Syspro ERP */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/60 px-3.5">
          <Link
            href={criarLinkComEmpresa(destinoInicial)}
            className={`flex items-center gap-2.5 transition-opacity hover:opacity-90 overflow-hidden ${
              collapsed ? "justify-center w-full" : ""
            }`}
          >
            {collapsed ? (
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground font-semibold text-sm">
                T
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Image
                  src="/logo-escura.png"
                  alt="Trilink"
                  width={256}
                  height={72}
                  style={{ width: "auto" }}
                  className="h-6 w-auto block dark:hidden object-contain shrink-0"
                />
                <Image
                  src="/logo-clara.png"
                  alt="Trilink"
                  width={256}
                  height={73}
                  style={{ width: "auto" }}
                  className="h-6 w-auto hidden dark:block object-contain shrink-0"
                />
                <Badge
                  variant="outline"
                  className="text-[11px] font-mono font-bold tracking-tight uppercase px-1.5 py-0 bg-muted/60 border-border/80 text-primary shrink-0"
                >
                  Syspro ERP
                </Badge>
              </div>
            )}
          </Link>
        </div>

        {/* Links de Navegação */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-5">
          {/* Grupo 1: Geral */}
          <div className="space-y-1">
            {!collapsed && (
              <span className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/55">
                Geral
              </span>
            )}
            {podeVerDashboard && (
              <Link
                href={criarLinkComEmpresa("/dashboard")}
                aria-current={pathname === "/dashboard" ? "page" : undefined}
                title="Dashboard"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/dashboard"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <LayoutDashboard className="size-4 shrink-0" />
                {!collapsed && <span>Dashboard</span>}
              </Link>
            )}


            {podeVerVendas && (
              <Link
                href={criarLinkComEmpresa("/vendas")}
                aria-current={pathname === "/vendas" ? "page" : undefined}
                title="Vendas"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/vendas"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <ShoppingCart className="size-4 shrink-0" />
                {!collapsed && <span>Vendas</span>}
              </Link>
            )}

            {podeVerEstoque && (
              <Link
                href={criarLinkComEmpresa("/estoque")}
                aria-current={pathname === "/estoque" ? "page" : undefined}
                title="Estoque / Kardex"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/estoque"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <PackageSearch className="size-4 shrink-0" />
                {!collapsed && <span>Estoque</span>}
              </Link>
            )}

            {podeVerRelatorios && (
              <Link
                href={criarLinkComEmpresa("/producao")}
                aria-current={pathname === "/producao" ? "page" : undefined}
                title="Produção"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/producao"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <Factory className="size-4 shrink-0" />
                {!collapsed && <span>Produção</span>}
              </Link>
            )}

            {podeVerRelatorios ? (
              <>
                <Link
                  href={criarLinkComEmpresa("/financeiro/pagar")}
                aria-current={pathname === "/financeiro/pagar" ? "page" : undefined}
                  title="Contas a Pagar"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    pathname === "/financeiro/pagar"
                      ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  } ${collapsed ? "justify-center px-2" : ""}`}
                >
                  <BanknoteArrowDown className="size-4 shrink-0" />
                  {!collapsed && <span>Contas a Pagar</span>}
                </Link>
                <Link
                  href={criarLinkComEmpresa("/financeiro/receber")}
                aria-current={pathname === "/financeiro/receber" ? "page" : undefined}
                  title="Contas a Receber"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    pathname === "/financeiro/receber"
                      ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  } ${collapsed ? "justify-center px-2" : ""}`}
                >
                  <BanknoteArrowUp className="size-4 shrink-0" />
                  {!collapsed && <span>Contas a Receber</span>}
                </Link>
              </>
            ) : null}
          </div>

          {/* Grupo 2: Inteligência & Relatórios */}
          {podeVerAlgumRelatorio && (
            <div className="space-y-1">
              {!collapsed ? (
                <button
                  type="button"
                  aria-expanded={relatoriosOpen}
                  onClick={() => setRelatoriosOpen(!relatoriosOpen)}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                >
                  <span>Relatórios</span>
                  <ChevronDown
                    className={`size-3 transition-transform duration-200 ${
                      relatoriosOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                </button>
              ) : (
                <div className="my-2 border-t border-border/50" />
              )}

              {/* Se a sidebar estiver colapsada, exibe o link geral de relatórios */}
              {collapsed ? (
                <Link
                  href={criarLinkComEmpresa(destinoRelatorios)}
                  title="Central de Relatórios"
                  className={`flex items-center justify-center rounded-lg p-2 text-xs font-semibold transition-all ${
                    pathname.startsWith("/relatorios")
                      ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  }`}
                >
                  <BarChart3 className="size-4 shrink-0" />
                </Link>
              ) : (
                relatoriosOpen && (
                  <div className="space-y-0.5 pl-1 animate-in fade-in duration-150">
                    {podeVerRelatorios ? (
                      <>
                        <span className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Vendas</span>
                        {relatoriosVendas.map((item) => {
                          const Icone = item.icone;
                          const ativo = pathname === "/relatorios" && abaAtiva === item.id;
                          return <Link key={item.id} aria-current={ativo ? "page" : undefined} href={criarLinkComEmpresa(`/relatorios?aba=${item.id}`)} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${ativo ? "bg-foreground/[0.055] font-semibold text-foreground shadow-[inset_2px_0_0_0_var(--primary)]" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}><Icone className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{item.label}</span></Link>;
                        })}
                      </>
                    ) : null}
                    {podeVerCompras ? (
                      <>
                        <span className="mt-2 block px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Compras
                        </span>
                        <Link
                          href={criarLinkComEmpresa("/relatorios/compras")}
                aria-current={pathname === "/relatorios/compras" ? "page" : undefined}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${
                            pathname === "/relatorios/compras"
                              ? "bg-foreground/[0.055] font-semibold text-foreground shadow-[inset_2px_0_0_0_var(--primary)]"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                          }`}
                        >
                          <ShoppingBasket className="size-3.5 shrink-0" />
                          <span className="truncate">Análise de Compras</span>
                        </Link>
                      </>
                    ) : null}
                    {podeVerEntregas ? (
                      <>
                        <span className="mt-2 block px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Entrega
                        </span>
                        <Link
                          href={criarLinkComEmpresa("/relatorios/entregas")}
                aria-current={pathname === "/relatorios/entregas" ? "page" : undefined}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${
                            pathname === "/relatorios/entregas"
                              ? "border-l-2 border-primary bg-muted font-bold text-foreground shadow-2xs"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                          }`}
                        >
                          <Truck className="size-3.5 shrink-0" />
                          <span className="truncate">Análise de Entrega</span>
                        </Link>
                      </>
                    ) : null}
                  </div>
                )
              )}
            </div>
          )}

          {/* Grupo 3: Administração */}
          {podeVerAdmin && (
            <div className="space-y-1">
              {!collapsed ? (
                <span className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/55">
                  Administração
                </span>
              ) : (
                <div className="my-2 border-t border-border/50" />
              )}

              <Link
                href="/usuarios"
                title="Usuários & Permissões"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/usuarios"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <UserCog className="size-4 shrink-0" />
                {!collapsed && <span>Usuários</span>}
              </Link>

              <Link
                href="/configuracoes"
                title="Configurações da API"
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  pathname === "/configuracoes"
                    ? "bg-foreground/[0.055] text-foreground font-semibold shadow-[inset_2px_0_0_0_var(--primary)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <Settings className="size-4 shrink-0" />
                {!collapsed && <span>Configurações</span>}
              </Link>
            </div>
          )}
        </div>

        {/* Rodapé da Sidebar: Perfil + Botão Colapsar */}
        <div className="border-t border-border/60 p-3 space-y-2">
          {/* Card do Usuário */}
          <div
            className={`flex items-center gap-2.5 rounded-xl bg-muted/40 p-2 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-mono text-xs font-bold text-primary">
              {extrairIniciais(userName)}
            </div>
            {!collapsed && (
              <div className="flex flex-1 flex-col min-w-0 leading-tight">
                <span className="truncate text-xs font-semibold text-foreground" title={userName}>
                  {userName.split(" ")[0]}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {perfilLabel}
                </span>
              </div>
            )}
            {!collapsed && <AlterarSenhaDialog compacto />}
            {!collapsed && <LogOutButton compacto />}
          </div>

          {collapsed ? (
            <div className="flex justify-center">
              <AlterarSenhaDialog compacto />
            </div>
          ) : null}

          {/* Botão de Colapsar / Expandir */}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleCollapse}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
            className={`w-full h-8 text-xs font-semibold text-muted-foreground hover:text-foreground ${
              collapsed ? "px-0 justify-center" : "justify-between px-2.5"
            }`}
          >
            {!collapsed && <span>Recolher menu</span>}
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </Button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. DRAWER MOBILE (Para Celulares e Tablets) */}
      {/* ========================================================= */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Overlay escuro */}
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={() => setMobileOpen(false)}
          />

          {/* Gaveta */}
          <div
            aria-label="Navegação principal"
            aria-modal="true"
            className="relative flex w-72 flex-col bg-card border-r border-border p-4 shadow-2xl animate-in slide-in-from-left duration-200"
            id="mobile-navigation"
            role="dialog"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Image
                  src="/logo-escura.png"
                  alt="Trilink"
                  width={256}
                  height={72}
                  style={{ width: "auto" }}
                  className="h-6 w-auto block dark:hidden object-contain"
                />
                <Image
                  src="/logo-clara.png"
                  alt="Trilink"
                  width={256}
                  height={73}
                  style={{ width: "auto" }}
                  className="h-6 w-auto hidden dark:block object-contain"
                />
                <Badge
                  variant="outline"
                  className="text-[11px] font-mono font-bold tracking-tight uppercase px-1.5 py-0 bg-muted/60 border-border/80 text-primary shrink-0"
                >
                  Syspro ERP
                </Badge>
              </div>
              <Button
                ref={fecharMenuRef}
                aria-label="Fechar menu"
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div
              className="flex-1 overflow-y-auto py-4 space-y-4"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) setMobileOpen(false);
              }}
            >
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Geral</span>
                {podeVerDashboard && (
                  <Link
                    href={criarLinkComEmpresa("/dashboard")}
                aria-current={pathname === "/dashboard" ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                      pathname === "/dashboard" ? "bg-muted text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <LayoutDashboard className="size-4" />
                    Dashboard
                  </Link>
                )}
                {podeVerVendas && (
                  <Link
                    href={criarLinkComEmpresa("/vendas")}
                aria-current={pathname === "/vendas" ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                      pathname === "/vendas" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <ShoppingCart className="size-4" />
                    Vendas
                  </Link>
                )}
                {podeVerEstoque && (
                  <Link
                    href={criarLinkComEmpresa("/estoque")}
                aria-current={pathname === "/estoque" ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                      pathname === "/estoque" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <PackageSearch className="size-4" />
                    Estoque
                  </Link>
                )}
              </div>

              {podeVerAlgumRelatorio && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Relatórios</span>
                  {podeVerRelatorios
                    ? relatoriosSubLinks.map((item) => (
                        <Link
                          key={item.id}
                          href={criarLinkComEmpresa(`/relatorios?aba=${item.id}`)}
                          aria-current={pathname === "/relatorios" && abaAtiva === item.id ? "page" : undefined}
                          className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs ${pathname === "/relatorios" && abaAtiva === item.id ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"}`}
                        >
                          <item.icone className="size-3.5 text-muted-foreground" />
                          {item.label}
                        </Link>
                      ))
                    : null}
                  {podeVerCompras ? (
                    <>
                      <span className="mt-3 block text-[11px] font-bold uppercase text-muted-foreground">
                        Compras
                      </span>
                      <Link
                        href={criarLinkComEmpresa("/relatorios/compras")}
                aria-current={pathname === "/relatorios/compras" ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs ${
                          pathname === "/relatorios/compras"
                            ? "bg-muted font-bold text-foreground"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <ShoppingBasket className="size-3.5" />
                        Análise de Compras
                      </Link>
                    </>
                  ) : null}
                  {podeVerEntregas ? (
                    <>
                      <span className="mt-3 block text-[11px] font-bold uppercase text-muted-foreground">
                        Entrega
                      </span>
                      <Link
                        href={criarLinkComEmpresa("/relatorios/entregas")}
                aria-current={pathname === "/relatorios/entregas" ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs ${
                          pathname === "/relatorios/entregas"
                            ? "bg-muted font-bold text-foreground"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <Truck className="size-3.5" />
                        Análise de Entrega
                      </Link>
                    </>
                  ) : null}
                </div>
              )}

              {podeVerAdmin && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Administração</span>
                  <Link
                    href="/usuarios"
                    className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-muted"
                  >
                    <UserCog className="size-4" />
                    Usuários
                  </Link>
                  <Link
                    href="/configuracoes"
                    className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-muted"
                  >
                    <Settings className="size-4" />
                    Configurações
                  </Link>
                </div>
              )}
            </div>

            <div className="border-t pt-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <div className="flex size-7 items-center justify-center rounded-full bg-primary/20 text-primary font-bold">
                  {extrairIniciais(userName)}
                </div>
                <span>{userName}</span>
              </div>
              <div className="flex items-center gap-2">
                <AlterarSenhaDialog compacto />
                <LogOutButton />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. CONTEÚDO PRINCIPAL + TOPBAR EXECUTIVA ANTI-SOBREPOSIÇÃO */}
      {/* ========================================================= */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        {/* Topbar Executiva com Layout Flex Protegido contra Colisões */}
        <header className="shrink-0 flex h-16 items-center justify-between gap-2 sm:gap-4 border-b border-border/60 bg-background/95 px-3 sm:px-6 backdrop-blur-md z-40">
          {/* Lado Esquerdo: Mobile Trigger + Breadcrumb + Status API */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            <Button
              ref={abrirMenuRef}
              aria-controls={mobileOpen ? "mobile-navigation" : undefined}
              aria-expanded={mobileOpen}
              aria-label="Abrir menu"
              variant="outline"
              size="icon"
              className="shrink-0 lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" />
            </Button>

            {/* Breadcrumb Elegante com Truncate */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs min-w-0 truncate">
              <span className="font-semibold text-muted-foreground hidden md:inline shrink-0">
                {breadcrumb.secao}
              </span>
              <span className="text-muted-foreground hidden md:inline shrink-0">/</span>
              <span className="font-bold text-foreground truncate" title={breadcrumb.pagina}>
                {breadcrumb.pagina}
              </span>
            </div>

          </div>

          {/* Lado Direito: Command Palette + Seletor Multi-Empresa + Tema + Perfil */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="shrink-0">
            <CommandPalette userRole={userRole} />
            </div>

            {empresas.length > 1 && (
              <div className="shrink min-w-0">
                <EmpresaNavSelect
                  empresas={empresas}
                  empresaSelecionada={empresaSelecionada}
                />
              </div>
            )}

            <div className="h-4 w-px bg-border/60 hidden sm:block shrink-0" />

            <div className="shrink-0">
              <ThemeToggle variant="switch" />
            </div>

            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-xs font-semibold text-foreground shrink-0">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span className="max-w-52 truncate" title={perfilLabel}>{perfilLabel}</span>
            </div>
          </div>
        </header>

        {/* Área de Visualização do Conteúdo */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
          <div className="w-full min-w-0 flex-1">
            {children}
          </div>

          {/* Rodapé discreto de contexto */}
          <footer className="mt-12 border-t border-border/60 pt-6 pb-2 text-xs text-muted-foreground">
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <span>Dados exibidos conforme as permissões do usuário.</span>
              <span className="text-[11px]">Trilink Software</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
