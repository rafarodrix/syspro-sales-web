"use client";

import { useState, useRef, useEffect } from "react";
import { ReportFooterContext } from "./report-footer-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Link from "next/link";
import { InstitutionalLogo } from "@/components/institutional-logo";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Wallet,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  KeyRound,
  LogOut,
} from "lucide-react";
import { ReportFavoritesProvider, useReportFavorites } from "@/components/report-favorites";
import { salvarWorkspace } from "@/app/actions/workspace";
import { PreferenceQueue } from "@/lib/preference-queue";
import { toast } from "sonner";
import { CompanyHealth } from "@/components/company-health";
import { EmpresaNavSelect } from "@/components/empresa-nav-select";
import { Palette, Star } from "lucide-react";
import { ThemeMenuItems } from "@/components/theme-menu-items";
import { AlterarSenhaDialog } from "@/components/alterar-senha-dialog";
import { useLogout } from "@/components/logout-button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { BuildUpdateNotice, ConnectionStatus, InstallGuide, AppDiagnostics } from "@/components/pwa-status";
import { Drawer } from "@/components/ui/drawer";
import { CommandPalette } from "@/components/command-palette";
import { itensGerais, itensAdministracao, criarLinkNavegacao, breadcrumbNavegacao, gruposRelatoriosPermitidos, itensRelatorios, rotaAtiva } from "@/lib/navigation";
import { nomesPerfis, temPermissao, rotaInicialPermitida } from "@/lib/role-permissions";

interface Empresa {
  id: string;
  cnpj: string;
  grupoId?: string;
  grupoNome?: string;
  razaoSocial: string;
}

const filaWorkspace = new PreferenceQueue();

interface AppShellProps {
  userId: string;
  workspaceInicial: { workspaceSidebarCollapsed: boolean; workspaceReportsExpanded: boolean };
  userName: string;
  userRole: string;
  empresas: Empresa[];
  empresaSelecionada?: string;
  children: React.ReactNode;
}

function corDominio(href: string) {
  if (href.startsWith("/financeiro") || href.includes("aba=financeiro")) return "text-dominio-financeiro";
  if (href.startsWith("/estoque")) return "text-dominio-estoque";
  if (href.startsWith("/relatorios/compras")) return "text-dominio-compras";
  if (href.startsWith("/producao")) return "text-dominio-producao";
  if (href.startsWith("/dashboard") || href.startsWith("/vendas") || href.startsWith("/relatorios")) return "text-dominio-comercial";
  return "text-primary";
}

function extrairIniciais(nome: string): string {
  if (!nome.trim()) return "US";
  const partes = nome.trim().split(" ").filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function AppShell(props: AppShellProps) {
  return <AuthenticatedShell key={JSON.stringify([props.userId, props.userRole, props.empresas.map(e => e.id).sort(), props.empresaSelecionada ?? null])} {...props} />;
}

function AuthenticatedShell(props: AppShellProps) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  useEffect(() => {
    const revogar = (event: StorageEvent) => {
      if (!["syspro:session-revoked","syspro:session-changed"].includes(event.key ?? "") || !event.newValue) return;
      void client.cancelQueries();
      client.clear();
      window.location.replace(event.key === "syspro:session-revoked" ? "/login" : "/");
    };
    window.addEventListener("storage", revogar);
    return () => {
      window.removeEventListener("storage", revogar);
      void client.cancelQueries();
    };
  }, [client]);
  return <QueryClientProvider client={client}><ReportFavoritesProvider userId={props.userId} role={props.userRole}><AppShellContent {...props}/></ReportFavoritesProvider></QueryClientProvider>;
}

function AppShellContent({
  userId,
  workspaceInicial,
  userName,
  userRole,
  empresas,
  empresaSelecionada,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const abaAtiva = searchParams.get("aba") || "curva-abc";

  const [senhaAberta, setSenhaAberta] = useState(false);
  const [reportFooterHelp, setReportFooterHelp] = useState<HTMLElement | null>(null);
  const [reportFooterAnalysis, setReportFooterAnalysis] = useState<HTMLElement | null>(null);
  const { loading: saindo, sair } = useLogout();
  const [collapsed, setCollapsed] = useState(workspaceInicial.workspaceSidebarCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [relatoriosOpen, setRelatoriosOpen] = useState(workspaceInicial.workspaceReportsExpanded);
  const abrirMenuRef = useRef<HTMLButtonElement>(null);

  function persistirWorkspace(alteracao: Partial<AppShellProps["workspaceInicial"]>) {
    void filaWorkspace.executar(userId, async () => {
      try {
        if (!await salvarWorkspace(userId, alteracao)) throw new Error("Preferência não salva");
      } catch {
        toast.error("Não foi possível salvar a preferência de navegação.", {
          action: { label: "Tentar novamente", onClick: () => persistirWorkspace(alteracao) },
        });
      }
    });
  }

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    persistirWorkspace({ workspaceSidebarCollapsed: next });
  }

  function toggleRelatorios() {
    const next = !relatoriosOpen;
    setRelatoriosOpen(next);
    persistirWorkspace({ workspaceReportsExpanded: next });
  }

  const breadcrumb = breadcrumbNavegacao(pathname, abaAtiva);
  const chaveAtalhos = JSON.stringify(["syspro:report-recents:v1", userId]);
  const permitidos = itensRelatorios.filter(item => temPermissao(userRole, item.permissao));
  const atual = permitidos.find(item => rotaAtiva(item.href, pathname, abaAtiva));
  const atualId = atual?.id;
  const [atalhos, setAtalhos] = useState<{ chave: string; recentes: string[] } | null>(null);
  useEffect(() => {
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) return;
      try {
        const dados = JSON.parse(localStorage.getItem(chaveAtalhos) ?? localStorage.getItem(JSON.stringify(["syspro:report-shortcuts:v1", userId])) ?? "{}");
        const ids = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0,12) : [];
        setAtalhos({chave:chaveAtalhos,recentes:ids(dados.recentes)});
      } catch { setAtalhos({chave:chaveAtalhos,recentes:[]}); }
    });
    return () => { ativo = false; };
  }, [chaveAtalhos,userId]);
  useEffect(() => {
    if (!atualId) return;
    let ativo = true;
    queueMicrotask(() => {
      if (ativo) setAtalhos(v => v?.chave === chaveAtalhos && v.recentes[0] !== atualId ? {...v,recentes:[atualId,...v.recentes.filter(id=>id!==atualId)].slice(0,6)} : v);
    });
    return () => { ativo = false; };
  }, [atualId,chaveAtalhos,atalhos?.chave]);
  useEffect(() => {
    if (atalhos?.chave !== chaveAtalhos) return;
    try { localStorage.setItem(chaveAtalhos,JSON.stringify({recentes:atalhos.recentes})); } catch { /* armazenamento indisponível */ }
  }, [atalhos,chaveAtalhos]);
  const preferenciasFavoritos = useReportFavorites();
  const favoritos = preferenciasFavoritos?.favoritos ?? [];
  const recentes = atalhos?.chave === chaveAtalhos ? atalhos.recentes : [];
  function renderAtalhos() {
    return <section aria-label="Atalhos de relatórios" className="space-y-2">
      {atualId && preferenciasFavoritos?.pronto && <Button type="button" variant="outline" className="min-h-11 w-full justify-start" aria-pressed={favoritos.includes(atualId)} onClick={()=>preferenciasFavoritos.alternar(atualId)}><Star aria-hidden className={favoritos.includes(atualId)?"fill-current size-4":"size-4"}/>{favoritos.includes(atualId)?"Remover dos favoritos":"Favoritar relatório"}</Button>}
      {([["Favoritos",favoritos],["Recentes",recentes]] as const).map(([titulo,ids])=>{
        const links = ids.flatMap(id=>permitidos.filter(item=>item.id===id));
        return links.length ? <div key={titulo}><p className="text-xs font-medium text-muted-foreground">{titulo}</p>{links.map(item=><Link key={item.id} prefetch={false} href={criarLinkComEmpresa(item.href)} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-xs hover:bg-muted"><item.icone className="size-4 shrink-0" aria-hidden/>{item.label}</Link>)}</div> : null;
      })}
    </section>;
  }


  const podeVerRelatorios = temPermissao(userRole, "relatorios:visualizar");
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
  const destinoInicial = rotaInicialPermitida(userRole);

  function criarLinkComEmpresa(href: string) {
    return criarLinkNavegacao(href, { pathname, empresa: empresaSelecionada, searchParams });
  }

  const linksGerais = itensGerais.filter(item => temPermissao(userRole, item.permissao))
    .map(item => ({ href: item.href, label: item.label, icon: item.icone }));

  function renderLinksGerais(mobile = false) {
    const compacto = collapsed && !mobile;
    return (
      <nav aria-label="Geral" className="space-y-1">
        {!compacto && <span className="block px-2.5 text-xs font-medium text-muted-foreground">Geral</span>}
        {linksGerais.map(({ href, label, icon: Icone }) => (
          <Link prefetch={false} key={href} href={criarLinkComEmpresa(href)}
            aria-current={pathname === href ? "page" : undefined}
            aria-label={label}
            title={label}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${mobile ? "min-h-11" : ""} ${compacto ? "justify-center px-2" : ""} ${pathname === href ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}>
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
    const grupos = gruposRelatoriosPermitidos(userRole, pathname, abaAtiva);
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
              <button type="button" aria-expanded={relatoriosOpen} onClick={toggleRelatorios}
                className="flex w-full items-center justify-between px-2.5 py-1 text-xs font-medium text-muted-foreground">
                Relatórios <ChevronDown className={`size-3 ${relatoriosOpen ? "" : "-rotate-90"}`} aria-hidden />
              </button>}
            {(mobile || relatoriosOpen) && grupos.map(g => (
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

  function renderConta(mobile = false) {
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className={mobile ? "size-11 shrink-0 rounded-full p-0" : `min-h-12 w-full justify-start gap-2.5 rounded-lg px-2 ${collapsed ? "justify-center px-0" : ""}`} aria-label={`Menu da conta de ${userName}`}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{extrairIniciais(userName)}</span>
            {!collapsed && !mobile && <>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-xs font-semibold">{userName}</span>
                <span className="block truncate text-[length:var(--texto-xs)] font-normal text-muted-foreground">{perfilLabel}</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side={mobile ? "bottom" : "top"} align={mobile ? "end" : "start"} className="w-60 max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="break-words">{userName}<span className="block font-normal">{perfilLabel}</span></DropdownMenuLabel>
          {linksAdmin.length > 0 && <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Administração</DropdownMenuLabel>
            {linksAdmin.map(({href,label,icone:Icone}) => (
              <DropdownMenuItem key={href} asChild className="min-h-11 sm:min-h-9">
                <Link prefetch={false} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => { if (mobile) setMobileOpen(false); }}><Icone aria-hidden />{label}</Link>
              </DropdownMenuItem>
            ))}
          </>}
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="min-h-11 sm:min-h-9"><Palette aria-hidden />Aparência</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <ThemeMenuItems />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem className="min-h-11 sm:min-h-9" onSelect={() => { if (mobile) setMobileOpen(false); setSenhaAberta(true); }}><KeyRound aria-hidden />Alterar senha</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" className="min-h-11 sm:min-h-9" disabled={saindo} onSelect={() => { void sair(); }}><LogOut aria-hidden />{saindo ? "Saindo..." : "Sair"}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="app-shell flex h-dvh max-h-dvh min-h-0 w-full min-w-0 overflow-hidden bg-background text-foreground pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:pl-0 lg:pr-0">
      <AlterarSenhaDialog aberto={senhaAberta} onOpenChange={setSenhaAberta} semGatilho />
      {/* ========================================================= */}
      {/* 1. SIDEBAR DESKTOP RETRÁTIL (Fixa na Viewport com Scroll Interno) */}
      {/* ========================================================= */}
      <aside
        className={`hidden lg:flex flex-col h-full border-r border-border/60 bg-[var(--superficie-baixa)] motion-safe:transition-[width] duration-150 ease-out select-none shrink-0 ${
          collapsed ? "w-[70px]" : "w-64"
        }`}
      >
        {/* Marca Trilink e origem dos dados */}
        <div className="flex h-16 shrink-0 items-center justify-center border-b border-border/60 px-3.5">
          <Link prefetch={false}
            href={criarLinkComEmpresa(destinoInicial)}
            aria-label="Trilink — início, dados Syspro ERP"
            className={`flex items-center gap-2.5 transition-opacity hover:opacity-90 overflow-hidden ${
              "justify-center w-full"
            }`}
          >
            {collapsed ? (
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground font-semibold text-sm">
                T
              </div>
            ) : (
              <div className="flex min-w-0 flex-col items-center gap-1">
                <InstitutionalLogo eager className="h-9" />
                <span className="text-xs font-medium text-muted-foreground">Syspro Reports</span>
              </div>
            )}
          </Link>
        </div>

        {/* Links de Navegação */}
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-3">
          {renderLinksGerais()}

          {renderRelatorios()}
        </div>

        {/* Rodapé da Sidebar: Perfil + Botão Colapsar */}
        <div className="border-t border-border/60 p-3 space-y-2">
          {renderConta()}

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
      }} titulo="Menu">
        <div className="space-y-4 p-4" onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) setMobileOpen(false);
        }}>
          {renderAtalhos()}
          {renderLinksGerais(true)}
          {renderRelatorios(true)}
          <div className="border-t border-linha pt-3">
            <div className="flex flex-wrap gap-2"><InstallGuide /><AppDiagnostics /></div>
          </div>
        </div>
      </Drawer>

      {/* ========================================================= */}
      {/* 3. CONTEÚDO PRINCIPAL + TOPBAR EXECUTIVA ANTI-SOBREPOSIÇÃO */}
      {/* ========================================================= */}
      <div className="app-shell-content flex flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <a href="#conteudo-principal" onClick={event => { event.preventDefault(); document.getElementById("conteudo-principal")?.focus(); }} className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-foreground focus:outline-2 focus:outline-primary">Ir para o conteúdo</a>
        {/* Topbar Executiva com Layout Flex Protegido contra Colisões */}
        <header className="shrink-0 flex min-h-[calc(3rem+env(safe-area-inset-top))] lg:min-h-14 lg:h-14 pt-[env(safe-area-inset-top)] lg:pt-0 items-center justify-between gap-2 sm:gap-4 border-b border-border/60 bg-background px-3 sm:px-6 z-40">
          {/* Lado Esquerdo: Mobile Trigger + Breadcrumb + Status API */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            <Link href={criarLinkComEmpresa(destinoInicial)} prefetch={false} aria-label="Trilink — início, Syspro Reports" className="flex min-h-11 min-w-0 flex-col justify-center gap-0.5 lg:hidden"><InstitutionalLogo eager className="h-6" /><span className="truncate text-[length:var(--texto-2xs)] text-muted-foreground">Syspro Reports</span></Link>

            {/* Breadcrumb Elegante com Truncate */}
            <div className="hidden lg:flex items-center gap-2 text-xs min-w-0 truncate">
              <span className="font-semibold text-muted-foreground hidden md:inline shrink-0">
                {breadcrumb.secao}
              </span>
              <span className="text-muted-foreground hidden md:inline shrink-0">/</span>
              <span className="font-semibold text-foreground truncate" title={breadcrumb.pagina}>
                {breadcrumb.pagina}
              </span>
            </div>

          </div>

          {/* Lado Direito: Pesquisa e seleção de empresas */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5 shrink">
            <div className="hidden sm:block shrink-0">
            <CommandPalette userRole={userRole} criarLink={criarLinkComEmpresa} />
            </div>

            {empresas.length > 1 && (
              <div className="shrink min-w-0">
                <EmpresaNavSelect
                  empresas={empresas}
                  empresaSelecionada={empresaSelecionada}
                />
              </div>
            )}
            <div className="lg:hidden shrink-0">{renderConta(true)}</div>
          </div>
        </header>
        <ConnectionStatus />
        <CompanyHealth key={userId} userId={userId} empresas={empresas} selecionada={empresaSelecionada} />
        <BuildUpdateNotice />

        {/* Área de Visualização do Conteúdo */}
        <main id="conteudo-principal" tabIndex={-1} className="app-shell-main min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-3 sm:p-5 lg:p-6 pb-4 lg:pb-6 flex flex-col justify-between">
          <div className={`w-full min-w-0 max-w-full flex-1 shrink-0 ${pathname === "/relatorios" ? "flex flex-col" : ""}`}>
            <ReportFooterContext.Provider value={{help:reportFooterHelp,analysis:reportFooterAnalysis}}>{children}</ReportFooterContext.Provider>
          </div>

          {/* Rodapé discreto de contexto */}
          <footer className="mt-8 shrink-0 border-t border-linha pt-3 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="no-print flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <div ref={setReportFooterHelp} id="report-footer-help" className="flex min-w-0 items-center empty:hidden" />
                <div ref={setReportFooterAnalysis} id="report-footer-analysis" className="flex min-w-0 flex-wrap items-center gap-2 empty:hidden" />
              </div>
              <span className="ml-auto text-[length:var(--texto-xs)]">Trilink Software{process.env.NEXT_PUBLIC_REPORTS_BUILD_ID && process.env.NEXT_PUBLIC_REPORTS_BUILD_ID !== "development" ? ` · Build ${process.env.NEXT_PUBLIC_REPORTS_BUILD_ID.slice(0, 8)}` : ""}</span>
            </div>
          </footer>
        </main>
        <nav aria-label="Navegação rápida" className="no-print flex shrink-0 items-stretch justify-around border-t border-linha bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
          {linksGerais.filter(item => ["/dashboard", "/vendas", "/estoque"].includes(item.href)).map(({href,label,icon:Icone}) => (
            <Link prefetch={false} key={href} href={criarLinkComEmpresa(href)} aria-current={pathname === href ? "page" : undefined}
              className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs ${pathname === href ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              <Icone aria-hidden className={`size-5 ${pathname === href ? corDominio(href) : ""}`} strokeWidth={pathname === href ? 2.5 : 1.75} />
              {href === "/dashboard" ? "Início" : label}
            </Link>
          ))}
          {podeVerRelatorios ? (
            <Link prefetch={false} href={criarLinkComEmpresa("/financeiro/receber")} aria-current={pathname.startsWith("/financeiro") ? "location" : undefined} className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs ${pathname.startsWith("/financeiro") ? "font-semibold text-primary" : "text-muted-foreground"}`}><Wallet aria-hidden className="size-5"/>Financeiro</Link>
          ) : podeVerAlgumRelatorio ? (
            <Link prefetch={false} href={criarLinkComEmpresa(destinoRelatorios)} aria-current={pathname.startsWith("/relatorios") ? "location" : undefined}
              className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs ${pathname.startsWith("/relatorios") ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              <BarChart3 aria-hidden className="size-5" /> Análises
            </Link>
          ) : null}
          <button ref={abrirMenuRef} type="button" aria-expanded={mobileOpen} aria-haspopup="dialog"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs text-muted-foreground">
            <Ellipsis aria-hidden className="size-5" /> Mais
          </button>
        </nav>
      </div>
    </div>
  );
}
