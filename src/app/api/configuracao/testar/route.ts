import { requisitarSyspro, SysproApiError } from "@/lib/syspro-api";
import { prisma } from "@/lib/database";
import { NextResponse } from "next/server";
import { aplicarLimite, autenticarApi, validarJson } from "@/lib/api-route";
import { dataInputParaSyspro, dataParaInput } from "@/lib/vendas";
import { configuracaoTesteSchema, sanitizarSysproUrl } from "@/lib/validations";

export async function POST(request: Request) {
  const autenticacao = await autenticarApi("configuracoes:gerenciar", "Acesso não autorizado.");
  if (!autenticacao.ok) return autenticacao.response;
  const session = autenticacao.value;

  const limite = aplicarLimite(`config:testar:${session.user.id}`, 20, 60_000, "Limite de testes atingido. Aguarde um momento.");
  if (limite) return limite;

  try {
    const json = await validarJson(request, configuracaoTesteSchema, "Configuração inválida.");
    if (!json.ok) return json.response;
    let config: { baseUrl: string; useIis: boolean; token?: string };
    if ("empresaId" in json.value) {
      const empresa = await prisma.empresa.findUnique({ where: { id: json.value.empresaId }, select: { sysproBaseUrl: true, sysproUseIis: true, sysproToken: true } });
      if (!empresa?.sysproBaseUrl) return NextResponse.json({ error: "Empresa ou servidor não encontrado." }, { status: 404 });
      config = { baseUrl: empresa.sysproBaseUrl, useIis: Boolean(empresa.sysproUseIis), token: empresa.sysproToken ?? undefined };
    } else config = json.value;
    const { baseUrl, useIis, token } = config;

    let sanitizedBase: string;
    try {
      sanitizedBase = sanitizarSysproUrl(baseUrl);
    } catch (urlErr) {
      return NextResponse.json(
        { error: urlErr instanceof Error ? urlErr.message : "URL inválida." },
        { status: 400 },
      );
    }

    const hoje = new Date();
    const seteDiasAtras = new Date(hoje.getTime() - 7 * 24 * 60 * 60 * 1000);
    const dtInicial = dataInputParaSyspro(dataParaInput(seteDiasAtras));
    const dtFinal = dataInputParaSyspro(dataParaInput(hoje));

    const isIis = useIis;
    const prefixo = isIis
      ? "/sysproserverisapi.dll/api/exporta/produto/venda"
      : "/api/exporta/produto/venda";
    
    const urlFinal = `${sanitizedBase}${prefixo}?dt_inicial=${dtInicial}&dt_final=${dtFinal}`;

    const inicio = performance.now();
    let resultado: { data: unknown; status: number };
    try {
      resultado = await requisitarSyspro<unknown>(config, {
        path: prefixo,
        params: new URLSearchParams({ dt_inicial: dtInicial, dt_final: dtFinal }),
        timeoutMs: 8000,
        signal: request.signal,
      });
    } catch (error) {
      const latencyMs = Math.round(performance.now() - inicio);
      const status = error instanceof SysproApiError ? error.status : undefined;
      const sugestao = status === 401
        ? token?.trim()
          ? "Token recusado. Confira o Token da API Syspro cadastrado para esta empresa."
          : "O SysproServer exigiu token (Authorization: Bearer). Preencha o Token da API Syspro desta empresa."
        : status === 404
          ? isIis
            ? "Recebeu 404. Tente desmarcar 'Com IIS' para usar /api/exporta/ direto."
            : "Recebeu 404. Tente marcar 'Com IIS' para usar /sysproserverisapi.dll/api/exporta/."
          : undefined;
      return NextResponse.json({
        ok: false, status, latencyMs, urlTestada: urlFinal, sugestao,
        error: status === 504 ? "Tempo limite de conexão excedido."
          : status === 401 || status === 404 ? `Servidor retornou HTTP ${status}`
          : error instanceof SysproApiError ? error.message : "Não foi possível conectar ao servidor Syspro.",
      });
    }
    const { data, status } = resultado;
    const fim = Math.round(performance.now() - inicio);
    if (!Array.isArray(data)) return NextResponse.json({ ok: false, status, latencyMs: fim, error: "Resposta incompatível com a API de vendas Syspro." });
    const registros = data.length;

    return NextResponse.json({
      ok: true,
      status,
      latencyMs: fim,
      urlTestada: urlFinal,
      registrosRetornados: registros,
      mensagem: `Conexão bem sucedida! ${registros} registros nos últimos 7 dias.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Erro ao testar conexão." },
      { status: 500 },
    );
  }
}
