import { cookies } from "next/headers";
import { erroPeriodo } from "@/lib/periodo";
import { requireAuth } from "@/lib/server-auth";
import { calcularPeriodoAnterior, dataParaInput } from "@/lib/vendas";
import { obterVendas, SalesIntegrationError, type EmpresaInfo } from "@/lib/sales-service";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { Permissao } from "@/lib/role-permissions";
import {
  resolverComparacao,
  type ModoComparacao,
} from "@/lib/periodo-comparacao";

export interface ServerPageContextOptions {
  permissao?: Permissao;
  searchParams: Promise<{
    empresa?: string;
    aba?: string;
    periodoInicial?: string;
    periodoFinal?: string;
    comparacao?: string;
    comparacaoInicial?: string;
    comparacaoFinal?: string;
  }>;
  carregarPeriodoAnterior?: boolean;
  comparacaoCalendarioClientes?: boolean;
  comparacaoMesAnteriorPadrao?: boolean;
  ignorarPeriodoCookie?: boolean;
  /**
   * Aba que busca os próprios dados no cliente (ex.: Vendas & Margem) não
   * precisa das vendas do período no servidor — evitava-se a consulta pesada
   * ao Syspro a cada navegação entre relatórios.
   */
  semVendas?: boolean;
}

export interface ServerPageContextResult {
  session: unknown;
  userId: string;
  userRole: string;
  isAdmin: boolean;
  empresas: EmpresaInfo[];
  empresaSelecionada: string;
  periodo: { inicial: string; final: string };
  periodoAnterior?: { inicial: string; final: string };
  vendas: VendaComEmpresa[];
  vendasAnteriores?: VendaComEmpresa[];
  comparacaoDisponivel?: boolean;
  erroInicial?: string;
  abaParam?: string;
  modoComparacao?: ModoComparacao;
  comparacaoPersonalizada?: { inicial: string; final: string };
}

export async function resolveServerPageContext({
  permissao,
  searchParams,
  carregarPeriodoAnterior = false,
  comparacaoCalendarioClientes = false,
  comparacaoMesAnteriorPadrao = false,
  ignorarPeriodoCookie = false,
  semVendas = false,
}: ServerPageContextOptions): Promise<ServerPageContextResult> {
  const { session, userRole, isAdmin, empresas } = await requireAuth(permissao);
  const {
    empresa: empresaParam,
    aba: abaParam,
    periodoInicial,
    periodoFinal,
    comparacao,
    comparacaoInicial,
    comparacaoFinal,
  } = await searchParams;
  const cookieStore = await cookies();
  const cookieEmpresa = cookieStore.get("syspro_empresa_ativa")?.value;

  const empresaAlvoStr = empresaParam || cookieEmpresa || "";
  const idsParam = empresaAlvoStr.split(",").map((s) => s.trim()).filter(Boolean);
  const saoIdsValidos = idsParam.length > 0 && idsParam.every((id) => empresas.some((e) => e.id === id));

  const empresaSelecionada =
    empresaAlvoStr === "todas"
      ? "todas"
      : saoIdsValidos
        ? empresaAlvoStr
        : (empresas[0]?.id ?? "");

  const hoje = new Date();
  const periodoPadrao = {
    inicial: dataParaInput(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
    final: dataParaInput(hoje),
  };

  const cookieDtInicial = cookieStore.get("syspro_periodo_inicial")?.value;
  const cookieDtFinal = cookieStore.get("syspro_periodo_final")?.value;

  const periodoQuery = {
    inicial: periodoInicial ?? "",
    final: periodoFinal ?? "",
  };
  const periodoCookie = {
    inicial: cookieDtInicial ?? "",
    final: cookieDtFinal ?? "",
  };
  const periodo = !erroPeriodo(periodoQuery)
    ? periodoQuery
    : ignorarPeriodoCookie
      ? periodoPadrao
      : erroPeriodo(periodoCookie)
        ? periodoPadrao
        : periodoCookie;
  const modosComparacao: ModoComparacao[] = [
    "automatico",
    "dias-anteriores",
    "mes-anterior",
    "ano-anterior",
    "personalizado",
  ];
  const comparacaoPersonalizada = {
    inicial: comparacaoInicial ?? "",
    final: comparacaoFinal ?? "",
  };
  const modoComparacaoSolicitado = modosComparacao.includes(
    comparacao as ModoComparacao,
  )
    ? (comparacao as ModoComparacao)
    : "mes-anterior";
  const modoComparacao =
    modoComparacaoSolicitado === "personalizado" &&
    erroPeriodo(comparacaoPersonalizada)
      ? "mes-anterior"
      : modoComparacaoSolicitado;

  let periodoAnterior: { inicial: string; final: string } | undefined;
  if (carregarPeriodoAnterior) {
    periodoAnterior = comparacaoMesAnteriorPadrao
      ? resolverComparacao(
          periodo,
          modoComparacao,
          modoComparacao === "personalizado"
            ? comparacaoPersonalizada
            : undefined,
        )
      : comparacaoCalendarioClientes && abaParam === "clientes"
        ? resolverComparacao(periodo, "mes-anterior")
        : calcularPeriodoAnterior(periodo.inicial, periodo.final);
  }

  const contexto: ServerPageContextResult = {
    session,
    userId: session.user.id,
    userRole,
    isAdmin,
    empresas,
    empresaSelecionada,
    periodo,
    periodoAnterior,
    vendas: [],
    vendasAnteriores: carregarPeriodoAnterior ? [] : undefined,
    comparacaoDisponivel: !carregarPeriodoAnterior,
    abaParam,
    modoComparacao,
    comparacaoPersonalizada:
      modoComparacao === "personalizado" ? comparacaoPersonalizada : undefined,
  };
  return semVendas ? contexto : carregarVendasContexto(contexto);
}

/** Reutiliza o contexto já autorizado sem consultar sessão/empresas novamente. Exclusivo do servidor. */
export async function carregarVendasContexto(ctx: ServerPageContextResult): Promise<ServerPageContextResult> {
  const consultar = (p: { inicial: string; final: string }) => obterVendas({
    actorId: ctx.userId, empresasLiberadas: ctx.empresas, empresaSelecionadaId: ctx.empresaSelecionada,
    dtInicial: p.inicial, dtFinal: p.final,
  });
  try {
    if (!ctx.periodoAnterior) return { ...ctx, vendas: await consultar(ctx.periodo) };
    const [vendas, anterior] = await Promise.all([
      consultar(ctx.periodo),
      consultar(ctx.periodoAnterior).then(dados => ({ dados, disponivel: true }), () => ({ dados: [] as VendaComEmpresa[], disponivel: false })),
    ]);
    return { ...ctx, vendas, vendasAnteriores: anterior.dados, comparacaoDisponivel: anterior.disponivel };
  } catch (error) {
    return { ...ctx, erroInicial: error instanceof SalesIntegrationError ? error.message : "Não foi possível carregar os dados de vendas." };
  }
}
