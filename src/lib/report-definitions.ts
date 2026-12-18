import type { LucideIcon } from "lucide-react";
import {
  BadgeDollarSign,
  CalendarDays,
  CreditCard,
  Factory,
  Layers,
  MapPin,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";

export interface ReportDefinition {
  id:
    | "curva-abc"
    | "clientes"
    | "margens"
    | "sazonalidade"
    | "departamentos"
    | "vendedores"
    | "geografico"
    | "financeiro"
    | "fornecedores";
  label: string;
  menuLabel: string;
  /** Termos úteis à busca, sem duplicar a identidade. */
  tituloBusca?: string;
  comparaPeriodo?: boolean;
  icone: LucideIcon;
  cor: string;
  desc: string;
}

export const REPORT_DEFINITIONS: readonly ReportDefinition[] = [
  {
    id: "curva-abc",
    label: "Curva ABC",
    menuLabel: "Curva ABC",
    icone: Sparkles,
    cor: "text-muted-foreground",
    desc: "Pareto 80/15/5 de faturamento e volume de itens",
  },
  {
    id: "departamentos",
    label: "Itens vendidos",
    menuLabel: "Itens vendidos",
    tituloBusca: "Itens, departamentos e histórico de vendas",
    icone: Layers,
    cor: "text-muted-foreground",
    desc: "Faturamento por categoria com itens detalhados",
  },
  {
    id: "clientes",
    label: "Clientes",
    menuLabel: "Clientes",
    icone: UserCheck,
    cor: "text-muted-foreground",
    desc: "Recorrência, concentração e Pareto da base de clientes",
  },
  {
    id: "margens",
    label: "Vendas & Margem",
    menuLabel: "Vendas & Margem",
    icone: BadgeDollarSign,
    cor: "text-muted-foreground",
    desc: "Margem por produto, custo de reposição e impacto das EDVs",
  },
  {
    id: "fornecedores",
    label: "Análise de Fornecedores",
    menuLabel: "Fornecedores",
    icone: Factory,
    cor: "text-muted-foreground",
    desc: "Vendas, margem e concentração por fornecedor do produto",
  },
  {
    id: "sazonalidade",
    comparaPeriodo: false,
    label: "Sazonalidade & Evolução",
    menuLabel: "Sazonalidade & Evolução",
    icone: CalendarDays,
    cor: "text-muted-foreground",
    desc: "Evolução diária e mensal, dias da semana e quinzenas",
  },
  {
    id: "vendedores",
    label: "Vendedores",
    menuLabel: "Vendedores",
    icone: Users,
    cor: "text-muted-foreground",
    desc: "Ranking de consultores, ticket médio e descontos",
  },
  {
    id: "geografico",
    label: "Cidade e UF",
    menuLabel: "Cidade e UF",
    icone: MapPin,
    cor: "text-muted-foreground",
    desc: "Distribuição por cidade ou UF, clientes atendidos e frete rateado",
  },
  {
    id: "financeiro",
    label: "Pagamentos e documentos",
    menuLabel: "Pagamentos e documentos",
    tituloBusca: "Financeiro & Fiscal · Formas de pagamento",
    icone: CreditCard,
    cor: "text-muted-foreground",
    desc: "Formas de pagamento declaradas e documentos fiscais",
  },
] as const;

