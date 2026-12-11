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
  MapPin,
  PackageSearch,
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
}

export const itensGerais: ItemNavegacao[] = [
  { id: "dashboard", label: "Dashboard", titulo: "Dashboard Executivo", categoria: "Navegação", href: "/dashboard", icone: LayoutDashboard, permissao: "dashboard:visualizar" },
  { id: "vendas", label: "Vendas", titulo: "Consulta Analítica de Vendas", categoria: "Navegação", href: "/vendas", icone: ShoppingCart, permissao: "vendas:visualizar" },
  { id: "estoque", label: "Estoque", titulo: "Movimentações / Kardex", categoria: "Navegação", href: "/estoque", icone: PackageSearch, permissao: "estoque:visualizar" },
  { id: "producao", label: "Produção", titulo: "Produção", categoria: "Navegação", href: "/producao", icone: Factory, permissao: "relatorios:visualizar" },
  { id: "pagar", label: "Contas a Pagar", titulo: "Contas a Pagar", categoria: "Navegação", href: "/financeiro/pagar", icone: BanknoteArrowDown, permissao: "relatorios:visualizar" },
  { id: "receber", label: "Contas a Receber", titulo: "Contas a Receber", categoria: "Navegação", href: "/financeiro/receber", icone: BanknoteArrowUp, permissao: "relatorios:visualizar" },
];

export const relatoriosVendas: ItemNavegacao[] = [
  { id: "curva-abc", label: "Curva ABC", titulo: "Curva ABC", categoria: "Relatórios", href: "/relatorios?aba=curva-abc", icone: Sparkles, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
  { id: "departamentos", label: "Departamentos", titulo: "Departamentos", categoria: "Relatórios", href: "/relatorios?aba=departamentos", icone: Layers, cor: "text-muted-foreground", permissao: "relatorios:visualizar" },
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
  { id: "compras", label: "Análise de Compras", titulo: "Análise de Compras", categoria: "Relatórios", href: "/relatorios/compras", icone: ShoppingBasket, permissao: "compras:visualizar" },
  { id: "entregas", label: "Análise de Entrega", titulo: "Análise de Entrega", categoria: "Relatórios", href: "/relatorios/entregas", icone: Truck, permissao: "entregas:visualizar" },
];

export const itensAdministracao: ItemNavegacao[] = [
  { id: "usuarios", label: "Usuários", titulo: "Gestão de Usuários & Acessos", categoria: "Administração", href: "/usuarios", icone: UserCog, permissao: "usuarios:gerenciar" },
  { id: "configuracoes", label: "Configurações", titulo: "Configurações da API Syspro", categoria: "Administração", href: "/configuracoes", icone: Settings, permissao: "configuracoes:gerenciar" },
];

export const comandosNavegacao = [
  ...itensGerais,
  ...itensRelatorios,
  ...itensAdministracao,
];

// Mantém o ícone disponível para consumidores que exibem a central de relatórios.
export const iconeCentralRelatorios = BarChart3;

const rotasOrigemPeriodo = new Set(["/dashboard", "/vendas", "/relatorios"]);
const rotasDestinoPeriodo = new Set(["/dashboard", "/vendas", "/relatorios", "/relatorios/compras", "/relatorios/entregas", "/financeiro/pagar", "/financeiro/receber"]);

export function criarLinkNavegacao(href: string, contexto: { pathname: string; empresa?: string; searchParams: Pick<URLSearchParams, "get"> }): string {
  const [path, query] = href.split("?");
  const params = new URLSearchParams(query);
  if (contexto.empresa) params.set("empresa", contexto.empresa);
  if (rotasOrigemPeriodo.has(contexto.pathname) && rotasDestinoPeriodo.has(path)) {
    const get = (key: string) => contexto.searchParams.get(key);
    const inicial = get("periodoInicial"), final = get("periodoFinal");
    if (inicial && final) { params.set("periodoInicial", inicial); params.set("periodoFinal", final); }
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
