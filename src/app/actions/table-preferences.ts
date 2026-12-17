"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { aplicarLimite } from "@/lib/api-route";
import { chaveTabelaSchema, configuracaoTabelaSchema, camposPreferenciaSchema, serializarPreferenciaTabela, type CampoPreferenciaTabela, type ConfiguracaoTabela } from "@/lib/preferencias-tabela";

async function usuarioAutorizado(contaEsperada: string, tabela: string) {
  if (!chaveTabelaSchema.safeParse(tabela).success) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id === contaEsperada ? session.user.id : null;
}

type ResultadoLeitura = { ok: true; configuracao: ConfiguracaoTabela | null; revisao: string | null } | { ok: false };
type ResultadoGravacao = { ok: true; revisao: string } | { ok: false; conflito?: true };
const revisaoDe = (dados: string) => createHash("sha256").update(dados).digest("hex");
const concorrencia = (erro: unknown) => typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002";

function interpretarPreferencia(registro: { configuracao: string } | null): ResultadoLeitura {
  if (!registro) return { ok: true, configuracao: null, revisao: null };
  // Dados legados ou corrompidos não equivalem a uma preferência inexistente.
  let dados: unknown;
  try { dados = JSON.parse(registro.configuracao); }
  catch { return { ok: false }; }
  const parsed = configuracaoTabelaSchema.safeParse(dados);
  return parsed.success ? { ok: true, configuracao: parsed.data, revisao: revisaoDe(registro.configuracao) } : { ok: false };
}

export async function carregarPreferenciaTabela(contaEsperada: string, tabela: string, tabelaLegada?: string): Promise<ResultadoLeitura> {
  const userId = await usuarioAutorizado(contaEsperada, tabela);
  if (!userId || aplicarLimite(`table-pref:read:${userId}`, 180, 60_000, "Muitas consultas.")) return { ok: false };
  if (tabelaLegada !== undefined && !chaveTabelaSchema.safeParse(tabelaLegada).success) return { ok: false };
  const buscar = (chave: string) => prisma.preferenciaTabela.findUnique({ where: { userId_tabela: { userId, tabela: chave } } });
  const registro = await buscar(tabela);
  if (registro || !tabelaLegada || tabelaLegada === tabela) return interpretarPreferencia(registro);

  const legado = interpretarPreferencia(await buscar(tabelaLegada));
  if (!legado.ok || !legado.configuracao) return legado;
  // Migração sob demanda, sempre da conta autenticada. Não sobrescrever o destino
  // nem remover a origem: uma gravação concorrente da chave canônica vence.
  const dados = serializarPreferenciaTabela(legado.configuracao);
  if (dados.length > 32_768 || aplicarLimite(`table-pref:write:${userId}`, 120, 60_000, "Muitas alterações.")) return { ok: false };
  try {
    await prisma.preferenciaTabela.create({ data: { userId, tabela, configuracao: dados } });
    return { ...legado, revisao: revisaoDe(dados) };
  } catch (erro) {
    if (!concorrencia(erro)) throw erro;
    const concorrente = await buscar(tabela);
    return concorrente ? interpretarPreferencia(concorrente) : { ok: false };
  }
}

/**
 * Patch de fatias com compare-and-swap sobre a configuração persistida.
 * Nenhuma mudança de schema SQL: a revisão opaca é derivada dos bytes atuais.
 * Conflito interrompe a gravação; o cliente deve apresentar a escolha de recarregar.
 */
export async function salvarPreferenciaTabela(
  contaEsperada: string, tabela: string, configuracao: ConfiguracaoTabela,
  revisaoEsperada: string | null, campos: CampoPreferenciaTabela[],
): Promise<ResultadoGravacao> {
  const userId = await usuarioAutorizado(contaEsperada, tabela);
  const parsed = configuracaoTabelaSchema.safeParse(configuracao);
  const patch = camposPreferenciaSchema.safeParse(campos);
  if (!userId || !parsed.success || !patch.success ||
      (revisaoEsperada !== null && (typeof revisaoEsperada !== "string" || !/^[a-f0-9]{64}$/.test(revisaoEsperada))) ||
      aplicarLimite(`table-pref:write:${userId}`, 120, 60_000, "Muitas alterações.")) return { ok: false };
  if (serializarPreferenciaTabela(parsed.data).length > 32_768) return { ok: false };
  const atual = await prisma.preferenciaTabela.findUnique({ where: { userId_tabela: { userId, tabela } } });
  const leitura = interpretarPreferencia(atual);
  if (!leitura.ok) return { ok: false };
  if (leitura.revisao !== revisaoEsperada) return { ok: false, conflito: true };
  const proxima = leitura.configuracao ? {
    ...leitura.configuracao,
    ...Object.fromEntries(patch.data.map(campo => [campo, parsed.data[campo]])),
  } : parsed.data;
  const dados = serializarPreferenciaTabela(proxima);
  if (dados.length > 32_768) return { ok: false };
  if (atual) {
    const resultado = await prisma.preferenciaTabela.updateMany({
      where: { userId, tabela, configuracao: atual.configuracao },
      data: { configuracao: dados },
    });
    if (resultado.count !== 1) return { ok: false, conflito: true };
  } else {
    try { await prisma.preferenciaTabela.create({ data: { userId, tabela, configuracao: dados } }); }
    catch (erro) { if (concorrencia(erro)) return { ok: false, conflito: true }; throw erro; }
  }
  return { ok: true, revisao: revisaoDe(dados) };
}
