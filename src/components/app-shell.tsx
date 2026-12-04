"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ShoppingBasket,
  Truck,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  ShieldCheck,
} from "lucide-react";
import { EmpresaNavSelect } from "@/components/empresa-nav-select";
import { ThemeToggle } from "@/components/theme-toggle";
import { AlterarSenhaDialog } from "@/components/alterar-senha-dialog";
import { LogOutButton } from "@/components/logout-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BuildUpdateNotice, ConnectionStatus, InstallGuide } from "@/components/pwa-status";
import { Drawer } from "@/components/ui/drawer";
import { CommandPalette } from "@/components/command-palette";
import { itensGerais, itensAdministracao, relatoriosVendas } from "@/lib/navigation";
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

function corDominio(href: string) {
  if (href.startsWith("/financeiro") || href.includes("aba=financeiro")) return "text-dominio-financeiro";
  if (href.startsWith("/estoque")) return "text-dominio-estoque";
  if (href.startsWith("/relatorios/compras")) return "text-dominio-compras";
  if (href.startsWith("/producao")) return "text-dominio-producao";
  if (href.startsWith("/dashboard") || href.startsWith("/vendas") || href.startsWith("/relatorios")) return "text-dominio-comercial";
  return "text-primary";
}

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
    if (pathname.startsWith("/financeiro/pagar")) return { secao: "Financeiro", pagina: "Contas a pagar" };
    if (pathname.startsWith("/financeiro/receber")) return { secao: "Financeiro", pagina: "Contas a receber" };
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
  const linksAdmin = itensAdministracao.filter(item => temPermissao(userRole, item.permissao));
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

  const linksGerais = itensGerais.filter(item => temPermissao(userRole, item.permissao))
    .map(item => ({ href: item.href, label: item.label, icon: item.icone }));

  function renderLinksGerais(mobile = false) {
    const compacto = collapsed && !mobile;
    return (
      <nav aria-label="Geral" className="space-y-1">
        {!compacto && <span className="block px-2.5 text-[length:var(--texto-2xs)] font-semibold uppercase tracking-wide text-muted-foreground">Geral</span>}
        {linksGerais.map(({ href, label, icon: Icone }) => (
          <Link prefetch={false} key={href} href={criarLinkComEmpresa(href)}
            aria-current={pathname === href ? "page" : undefined}
            aria-label={label}
            title={label}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${mobile ? "min-h-11" : ""} ${compacto ? "justify-center px-2" : ""} ${pathname === href ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}>
            <Icone className={`size-4 shrink-0 ${pathname === href ? corDominio(href) : ""}`} aria-hidden />
            {!compacto && <span>{label}</span>}
          </Link>
        ))}
      </nav>
    );
  }

  function renderRelatorios(mobile = false) {
    if (!podeVerAlgumRelatorio) return null;
    const compacto = collapsed && !mobile;
    const grupos = [
      { label: "Vendas", links: podeVerRelatorios ? relatoriosVendas.map(item => ({
        href: `/relatorios?aba=${item.id}`, label: item.label, icon: item.icone,
        ativo: pathname === "/relatorios" && abaAtiva === item.id,
      })) : [] },
      { label: "Compras", links: podeVerCompras ? [{ href: "/relatorios/compras", label: "Análise de Compras", icon: ShoppingBasket, ativo: pathname === "/relatorios/compras" }] : [] },
      { label: "Entrega", links: podeVerEntregas ? [{ href: "/relatorios/entregas", label: "Análise de Entrega", icon: Truck, ativo: pathname === "/relatorios/entregas" }] : [] },
    ];
    const classe = (ativo: boolean) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${mobile ? "min-h-11" : ""} ${ativo ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`;
    return (
      <nav aria-label="Relatórios" className="space-y-1">
        {compacto ? (
          <Link prefetch={false} href={criarLinkComEmpresa(destinoRelatorios)} aria-label="Central de Relatórios" title="Central de Relatórios" aria-current={pathname.startsWith("/relatorios") ? "location" : undefined}
            className={classe(pathname.startsWith("/relatorios")) + " justify-center"}>
            <BarChart3 className="size-4" aria-hidden />
          </Link>
        ) : (
          <>
            {mobile ? <span className="block px-2.5 text-xs font-semibold text-muted-foreground">Relatórios</span> :
              <button type="button" aria-expanded={relatoriosOpen} onClick={() => setRelatoriosOpen(v => !v)}
                className="flex w-full items-center justify-between px-2.5 py-1 text-[length:var(--texto-2xs)] font-semibold uppercase tracking-wide text-muted-foreground">
                Relatórios <ChevronDown className={`size-3 ${relatoriosOpen ? "" : "-rotate-90"}`} aria-hidden />
              </button>}
            {(mobile || relatoriosOpen) && grupos.filter(g => g.links.length).map(g => (
              <div key={g.label} className="space-y-0.5">
                <span className="block px-2.5 pt-2 text-[length:var(--texto-xs)] font-medium text-muted-foreground">{g.label}</span>
                {g.links.map(({href,label,icon: Icone,ativo}) => (
                  <Link prefetch={false} key={href} href={criarLinkComEmpresa(href)} aria-current={ativo ? "page" : undefined} className={classe(ativo)}>
                    <Icone className={`size-3.5 shrink-0 ${ativo ? corDominio(href) : ""}`} aria-hidden /> <span>{label}</span>
                  </Link>
                ))}
              </div>
            ))}
          </>
        )}
      </nav>
    );
  }

  function renderAdmin(mobile = false) {
    if (!linksAdmin.length) return null;
    const compacto = collapsed && !mobile;
    return (
      <nav aria-label="Administração" className="space-y-1">
        {!compacto && <span className="block px-2.5 text-[length:var(--texto-2xs)] font-semibold uppercase tracking-wide text-muted-foreground">Administração</span>}
        {linksAdmin.map(({href,label,icone:Icone}) => (
          <Link prefetch={false} key={href} href={href} aria-current={pathname === href ? "page" : undefined} aria-label={label} title={label}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${mobile ? "min-h-11" : ""} ${compacto ? "justify-center" : ""} ${pathname === href ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}>
            <Icone className="size-4 shrink-0" aria-hidden />{!compacto && <span>{label}</span>}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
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
          <Link prefetch={false}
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
          {renderLinksGerais()}

          {renderRelatorios()}
          {renderAdmin()}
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
            <div className="flex justify-center gap-1">
              <AlterarSenhaDialog compacto />
              <LogOutButton compacto />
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
      <Drawer aberto={mobileOpen} onOpenChange={(open) => {
        setMobileOpen(open);
        if (!open) requestAnimationFrame(() => abrirMenuRef.current?.focus());
      }} titulo="Menu" meta={perfilLabel}>
        <div className="space-y-4 p-4" onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}>
          {renderLinksGerais(true)}
          {renderRelatorios(true)}
          {renderAdmin(true)}
          <div className="border-t border-linha pt-3">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-full bg-muted font-semibold">{extrairIniciais(userName)}</span>
              <span className="min-w-0 break-words text-sm font-medium">{userName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AlterarSenhaDialog compacto />
              <LogOutButton />
              <InstallGuide />
            </div>
          </div>
        </div>
      </Drawer>

      {/* ========================================================= */}
      {/* 3. CONTEÚDO PRINCIPAL + TOPBAR EXECUTIVA ANTI-SOBREPOSIÇÃO */}
      {/* ========================================================= */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        {/* Topbar Executiva com Layout Flex Protegido contra Colisões */}
        <header className="shrink-0 flex min-h-14 lg:h-16 pt-[env(safe-area-inset-top)] lg:pt-0 items-center justify-between gap-2 sm:gap-4 border-b border-border/60 bg-background/95 px-3 sm:px-6 backdrop-blur-md z-40">
          {/* Lado Esquerdo: Mobile Trigger + Breadcrumb + Status API */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            <span className="font-semibold text-primary lg:hidden">Syspro</span>

            {/* Breadcrumb Elegante com Truncate */}
            <div className="hidden lg:flex items-center gap-2 text-xs min-w-0 truncate">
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
            <div className="hidden sm:block shrink-0">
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

            <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-muted-foreground shrink-0">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span className="max-w-52 truncate" title={perfilLabel}>{perfilLabel}</span>
            </div>
          </div>
        </header>
        <ConnectionStatus />
        <BuildUpdateNotice />

        {/* Área de Visualização do Conteúdo */}
        <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-8 flex flex-col justify-between">
          <div className="w-full min-w-0 flex-1">
            {children}
          </div>

          {/* Rodapé discreto de contexto */}
          <footer className="mt-12 border-t border-border/60 pt-6 pb-2 text-xs text-muted-foreground">
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <span>Dados exibidos conforme as permissões do usuário.</span>
              <span className="text-[11px]">Trilink Software{process.env.NEXT_PUBLIC_REPORTS_BUILD_ID && process.env.NEXT_PUBLIC_REPORTS_BUILD_ID !== "development" ? ` · Build ${process.env.NEXT_PUBLIC_REPORTS_BUILD_ID.slice(0, 8)}` : ""}</span>
            </div>
          </footer>
        </main>
        <nav aria-label="Navegação rápida" className="no-print flex shrink-0 items-stretch justify-around border-t border-linha bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
          {linksGerais.filter(item => ["/dashboard", "/vendas", "/estoque"].includes(item.href)).map(({href,label,icon:Icone}) => (
            <Link prefetch={false} key={href} href={criarLinkComEmpresa(href)} aria-current={pathname === href ? "page" : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs ${pathname === href ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              <Icone aria-hidden className={`size-5 ${pathname === href ? corDominio(href) : ""}`} strokeWidth={pathname === href ? 2.5 : 1.75} />
              {href === "/dashboard" ? "Início" : label}
            </Link>
          ))}
          {podeVerAlgumRelatorio && (
            <Link prefetch={false} href={criarLinkComEmpresa(destinoRelatorios)} aria-current={pathname.startsWith("/relatorios") ? "location" : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs ${pathname.startsWith("/relatorios") ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              <BarChart3 aria-hidden className="size-5" /> Análises
            </Link>
          )}
          <button ref={abrirMenuRef} type="button" aria-expanded={mobileOpen} aria-haspopup="dialog"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs text-muted-foreground">
            <Ellipsis aria-hidden className="size-5" /> Mais
          </button>
        </nav>
      </div>
    </div>
  );
}
