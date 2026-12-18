import {
  BadgeDollarSign,
  BanknoteArrowDown,
  BanknoteArrowUp,
  Factory,
  BarChart3,
  CalendarDays,
  CreditCard,
  Layers,
  LayoutDashboard,
  Target,
  MapPin,
  PackageSearch,
  PackageCheck,
  Settings,
  ShoppingBasket,
  Truck,
  ShoppingCart,
  Sparkles,
  UserCheck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { temPermissao, type Permissao, type PerfisFonte } from "@/lib/role-permissions";

export type CategoriaNavegacao = "Navegação" | "Relatórios" | "Administração";

export interface ItemNavegacao {
  id: string;
  label: string;
  titulo: string;
  categoria: CategoriaNavegacao;
  href: string;
  icone: LucideIcon;
  permissao: Permissao;
  cor?: string;
  breadcrumb?: { secao: string; pagina: string };
}

export const itensGerais: ItemNavegacao[] = [
  { id: "dashboard", breadcrumb: { secao: "Visão Geral", pagina: "Visão 360°" }, label: "Dashboard", titulo: "Dashboard Executivo", categoria: "Navegação", href: "/dashboard", icone: LayoutDashboard, permissao: "dashboard:visualizar" },
  { id: "oportunidades", breadcrumb: { secao: "Visão Geral", pagina: "Central de oportunidades" }, label: "Oportunidades", titulo: "Central de oportunidades", categoria: "Navegação", href: "/oportunidades", icone: Target, permissao: "dashboard:visualizar" },
  { id: "vendas", breadcrumb: { secao: "Comercial", pagina: "Consulta de Vendas" }, label: "Vendas", titulo: "Consulta Analítica de Vendas", categoria: "Navegação", href: "/vendas", icone: ShoppingCart, permissao: "vendas:visualizar" },
  { id: "estoque", breadcrumb: { secao: "Estoque", pagina: "Movimentações / Kardex" }, label: "Estoque", titulo: "Movimentações / Kardex", categoria: "Navegação", href: "/estoque", icone: PackageSearch, permissao: "estoque:visualizar" },
  { id: "producao", breadcrumb: { secao: "Geral", pagina: "Produção" }, label: "Produção", titulo: "Produção", categoria: "Navegação", href: "/producao", icone: Factory, permissao: "relatorios:visualizar" },
  { id: "pagar", breadcrumb: { secao: "Financeiro", pagina: "Contas a pagar" }, label: "Contas a Pagar", titulo: "Contas a Pagar", categoria: "Navegação", href: "/financeiro/pagar", icone: BanknoteArrowDown, permissao: "relatorios:visualizar" },
  { id: "receber", breadcrumb: { secao: "Financeiro", pagina: "Contas a receber" }, label: "Contas a Receber", titulo: "Contas a Receber", categoria: "Navegação", href: "/financeiro/receber", icone: BanknoteArrowUp, permissao: "relatorios:visualizar" },
];

export const relatoriosVendas: ItemNavegacao[] = [
  { id: "curva-abc", label: "Curva ABC", titulo: "Curva ABC", categoria: "Relatórios", href: "/relatorios?aba=curva-abc", icone: Sparkles, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "departamentos", label: "Itens vendidos", titulo: "Itens, departamentos e histórico de vendas", categoria: "Relatórios", href: "/relatorios?aba=departamentos", icone: Layers, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "clientes", label: "Clientes", titulo: "Clientes", categoria: "Relatórios", href: "/relatorios?aba=clientes", icone: UserCheck, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "margens", label: "Vendas & Margem", titulo: "Vendas & Margem", categoria: "Relatórios", href: "/relatorios?aba=margens", icone: BadgeDollarSign, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "fornecedores", label: "Fornecedores", titulo: "Análise de Fornecedores", categoria: "Relatórios", href: "/relatorios?aba=fornecedores", icone: Factory, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "sazonalidade", label: "Sazonalidade & Evolução", titulo: "Sazonalidade & Evolução", categoria: "Relatórios", href: "/relatorios?aba=sazonalidade", icone: CalendarDays, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "vendedores", label: "Vendedores", titulo: "Vendedores", categoria: "Relatórios", href: "/relatorios?aba=vendedores", icone: Users, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "geografico", label: "Cidade e UF", titulo: "Cidade e UF", categoria: "Relatórios", href: "/relatorios?aba=geografico", icone: MapPin, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "financeiro", label: "Financeiro & Fiscal", titulo: "Financeiro & Formas de Pagto", categoria: "Relatórios", href: "/relatorios?aba=financeiro", icone: CreditCard, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
];

export const itensRelatorios: ItemNavegacao[] = [
  ...relatoriosVendas,
  { id: "compras", breadcrumb: { secao: "Relatórios / Compras", pagina: "Análise de Compras" }, label: "Análise de Compras", titulo: "Análise de Compras", categoria: "Relatórios", href: "/relatorios/compras", icone: ShoppingBasket, permissao: "compras:visualizar" },
  { id: "separacao", breadcrumb: { secao: "Relatórios / Pedidos", pagina: "Análise de Separação" }, label: "Separação", titulo: "Análise de Separação", categoria: "Relatórios", href: "/relatorios/separacao", icone: PackageCheck, permissao: "separacao:visualizar" },
  { id: "entregas", breadcrumb: { secao: "Relatórios / Pedidos", pagina: "Análise de Entrega" }, label: "Entregas", titulo: "Análise de Entrega", categoria: "Relatórios", href: "/relatorios/entregas", icone: Truck, permissao: "entregas:visualizar" },
];

export const itensAdministracao: ItemNavegacao[] = [
  { id: "usuarios", breadcrumb: { secao: "Administração", pagina: "Gestão de Usuários" }, label: "Usuários", titulo: "Gestão de Usuários & Acessos", categoria: "Administração", href: "/usuarios", icone: UserCog, permissao: "usuarios:gerenciar" },
  { id: "configuracoes", breadcrumb: { secao: "Administração", pagina: "Configurações" }, label: "Configurações", titulo: "Configurações da API Syspro", categoria: "Administração", href: "/configuracoes", icone: Settings, permissao: "configuracoes:gerenciar" },
];

export const comandosNavegacao = [
  ...itensGerais,
  ...itensRelatorios,
  ...itensAdministracao,
];

// Mantém o ícone disponível para consumidores que exibem a central de relatórios.
export const iconeCentralRelatorios = BarChart3;

const rotasOrigemPeriodo = new Set(["/dashboard", "/oportunidades", "/vendas", "/relatorios"]);
const rotasDestinoPeriodo = new Set(["/dashboard", "/oportunidades", "/vendas", "/relatorios", "/relatorios/compras", "/relatorios/entregas", "/relatorios/separacao", "/financeiro/pagar", "/financeiro/receber"]);

export function criarLinkNavegacao(href: string, contexto: { pathname: string; empresa?: string; searchParams: Pick<URLSearchParams, "get">; periodo?: { inicial:string;final:string } }): string {
  const [path, query] = href.split("?");
  const params = new URLSearchParams(query);
  if (contexto.empresa) params.set("empresa", contexto.empresa);
  if (rotasOrigemPeriodo.has(contexto.pathname) && rotasDestinoPeriodo.has(path)) {
    const get = (key: string) => contexto.searchParams.get(key);
    const inicial = get("periodoInicial"), final = get("periodoFinal");
    const periodo = inicial && final ? {inicial,final} : contexto.periodo;
    if (periodo?.inicial && periodo.final) { params.set("periodoInicial", periodo.inicial); params.set("periodoFinal", periodo.final); }
    const comparacao = get("comparacao");
    if (comparacao) params.set("comparacao", comparacao);
    const ci = get("comparacaoInicial"), cf = get("comparacaoFinal");
    if (comparacao === "personalizado" && ci && cf) { params.set("comparacaoInicial", ci); params.set("comparacaoFinal", cf); }
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

function normalizarBusca(valor: string): string {
  return valor.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").trim();
}

export function buscarComandos(perfis: PerfisFonte, busca: string): ItemNavegacao[] {
  const termos = normalizarBusca(busca).split(/\s+/).filter(Boolean);
  return comandosNavegacao.filter(item => {
    if (!temPermissao(perfis, item.permissao)) return false;
    const texto = normalizarBusca([item.label, item.titulo, item.categoria, item.id].join(" "));
    return termos.every(termo => texto.includes(termo));
  });
}

export function rotaAtiva(href: string, pathname: string, aba: string): boolean {
  const [path, query] = href.split("?");
  const atual = pathname === "/relatorios/pedidos" ? "/relatorios/entregas" : pathname;
  const abaDestino = new URLSearchParams(query).get("aba");
  return path === atual && (!abaDestino || abaDestino === aba);
}

export function breadcrumbNavegacao(pathname: string, aba: string) {
  const item = comandosNavegacao.find(i => rotaAtiva(i.href, pathname, aba));
  if (item) return item.breadcrumb ?? { secao: item.categoria, pagina: item.label };
  return pathname === "/relatorios" ? { secao: "Relatórios", pagina: "Central de Relatórios" } : { secao: "Syspro Reports", pagina: "Visão Geral" };
}

export function gruposRelatoriosPermitidos(perfis: PerfisFonte, pathname: string, aba: string) {
  return [
    { label: "Vendas", itens: relatoriosVendas },
    { label: "Compras", itens: itensRelatorios.filter(i => i.id === "compras") },
    { label: "Pedidos", itens: itensRelatorios.filter(i => i.id === "entregas" || i.id === "separacao") },
  ].map(grupo => ({ label: grupo.label, links: grupo.itens.filter(i => temPermissao(perfis, i.permissao)).map(i => ({ href: i.href, label: i.label, icon: i.icone, ativo: rotaAtiva(i.href, pathname, aba) })) })).filter(g => g.links.length);
}
