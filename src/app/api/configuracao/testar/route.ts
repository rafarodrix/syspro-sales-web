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
    let response: Response;
    const signal = AbortSignal.timeout(8000);
    try {
      response = await fetch(urlFinal, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(token?.trim() ? { Authorization: `Bearer ${token.trim()}` } : {}),
        },
        signal,
        cache: "no-store",
        redirect: "error",
      });
    } catch {
      const fim = Math.round(performance.now() - inicio);
      return NextResponse.json({
        ok: false,
        latencyMs: fim,
        urlTestada: urlFinal,
        error: signal.aborted ? "Tempo limite de conexão excedido." : "Não foi possível conectar ao servidor Syspro.",
      });
    }

    if (!response.ok) {
      const fim = Math.round(performance.now() - inicio);
      await response.body?.cancel().catch(() => {});
      let sugestao: string | undefined;
      if (response.status === 401) {
        sugestao = token?.trim()
          ? "Token recusado. Confira o Token da API Syspro cadastrado para esta empresa."
          : "O SysproServer exigiu token (Authorization: Bearer). Preencha o Token da API Syspro desta empresa.";
      }
      if (response.status === 404) {
        sugestao = isIis
          ? "Recebeu 404. Tente desmarcar 'Com IIS' para usar /api/exporta/ direto."
          : "Recebeu 404. Tente marcar 'Com IIS' para usar /sysproserverisapi.dll/api/exporta/.";
      }
      return NextResponse.json({
        ok: false,
        status: response.status,
        latencyMs: fim,
        urlTestada: urlFinal,
        sugestao,
        error: `Servidor retornou HTTP ${response.status}`,
      });
    }

    const data = await response.json().catch(() => null);
    const fim = Math.round(performance.now() - inicio);
    if (!Array.isArray(data)) return NextResponse.json({ ok: false, status: response.status, latencyMs: fim, error: signal.aborted ? "Tempo limite ao receber os dados." : "Resposta incompatível com a API de vendas Syspro." });
    const registros = data.length;

    return NextResponse.json({
      ok: true,
      status: response.status,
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
