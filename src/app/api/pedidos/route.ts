import { NextRequest, NextResponse } from "next/server";
import { aplicarLimite, autenticarApi, buscarEmpresaAutorizada, validarJson } from "@/lib/api-route";
import { obterPedidos } from "@/lib/pedidos-service";
import { SysproApiError } from "@/lib/syspro-api";
import { z } from "zod";
import { vendasQuerySchema } from "@/lib/validations";
import { resolverConfiguracaoSyspro } from "@/lib/config-syspro";

export async function POST(request: NextRequest) {
  const visao = request.nextUrl.searchParams.get("visao") ?? "entregas";
  const modo = z.enum(["separacao", "entregas"]).safeParse(visao);
  if (!modo.success) return NextResponse.json({ error: "Visão inválida." }, { status: 400 });
  const autenticacao = await autenticarApi(modo.data === "separacao" ? "separacao:visualizar" : "entregas:visualizar", "Perfil sem permissão para esta visão de pedidos.");
  if (!autenticacao.ok) return autenticacao.response;
  const session = autenticacao.value;

  const limite = aplicarLimite(`pedidos:${session.user.id}`, 12, 60_000, "Limite de consultas excedido. Aguarde alguns instantes.");
  if (limite) return limite;

  const json = await validarJson(request, vendasQuerySchema, "Parâmetros inválidos.");
  if (!json.ok) return json.response;
  const { empresaId, dtInicial, dtFinal, forcarAtualizacao } = json.value;
  if (empresaId === "todas" || empresaId.includes(",")) {
    return NextResponse.json(
      { error: "Selecione uma única empresa para consultar pedidos." },
      { status: 400 },
    );
  }

  const empresa = await buscarEmpresaAutorizada(session, empresaId);
  if (!empresa) {
    return NextResponse.json({ error: "Empresa não encontrada ou não liberada." }, { status: 403 });
  }

  const configuracao = resolverConfiguracaoSyspro(empresa);

  try {
    const pedidos = await obterPedidos({
      empresa: {
        id: empresa.id,
        baseUrl: configuracao.baseUrl,
        useIis: configuracao.useIis,
        token: configuracao.token,
        empresaCodigo: empresa.empresaCodigo,
      },
      inicial: dtInicial,
      final: dtFinal,
      signal: request.signal,
      forcarAtualizacao,
    });
    return NextResponse.json(
      { pedidos: modo.data === "separacao" ? pedidos.map(pedido => ({ ...pedido, entregador: null, idEntregador: undefined, horaSaida: null, horaFechamento: null })) : pedidos },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof SysproApiError) {
      return NextResponse.json({ error: error.message, rotaNaoLiberada: error.status === 404 }, { status: error.status === 401 || error.status === 403 ? 502 : error.status ?? 502 });
    }
    console.error("[api/pedidos] Erro ao consultar pedidos:", error);
    return NextResponse.json({ error: "Não foi possível consultar os pedidos." }, { status: 502 });
  }
}
