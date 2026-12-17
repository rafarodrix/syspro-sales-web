"use server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { aplicarLimite } from "@/lib/api-route";
import { chaveTabelaSchema, configuracaoTabelaSchema, type ConfiguracaoTabela } from "@/lib/preferencias-tabela";

async function usuarioAutorizado(contaEsperada: string, tabela: string) {
  if (!chaveTabelaSchema.safeParse(tabela).success) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id === contaEsperada ? session.user.id : null;
}

type ResultadoLeitura = { ok: true; configuracao: ConfiguracaoTabela | null } | { ok: false };

function interpretarPreferencia(registro: { configuracao: string } | null): ResultadoLeitura {
  if (!registro) return { ok: true, configuracao: null };
  // Dados legados ou corrompidos não equivalem a uma preferência inexistente.
  let dados: unknown;
  try { dados = JSON.parse(registro.configuracao); }
  catch { return { ok: false }; }
  const parsed = configuracaoTabelaSchema.safeParse(dados);
  return parsed.success ? { ok: true, configuracao: parsed.data } : { ok: false };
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
  const dados = JSON.stringify(legado.configuracao);
  if (dados.length > 32_768 || aplicarLimite(`table-pref:write:${userId}`, 120, 60_000, "Muitas alterações.")) return { ok: false };
  try {
    await prisma.preferenciaTabela.create({ data: { userId, tabela, configuracao: dados } });
    return legado;
  } catch (erro) {
    if (typeof erro !== "object" || erro === null || !("code" in erro) || erro.code !== "P2002") throw erro;
    const concorrente = await buscar(tabela);
    return concorrente ? interpretarPreferencia(concorrente) : { ok: false };
  }
}

export async function salvarPreferenciaTabela(contaEsperada: string, tabela: string, configuracao: ConfiguracaoTabela): Promise<boolean> {
  const userId = await usuarioAutorizado(contaEsperada, tabela);
  const parsed = configuracaoTabelaSchema.safeParse(configuracao);
  if (!userId || !parsed.success || aplicarLimite(`table-pref:write:${userId}`, 120, 60_000, "Muitas alterações.")) return false;
  const dados = JSON.stringify(parsed.data);
  if (dados.length > 32_768) return false;
  await prisma.preferenciaTabela.upsert({
    where: { userId_tabela: { userId, tabela } },
    create: { userId, tabela, configuracao: dados },
    update: { configuracao: dados },
  });
  return true;
}
