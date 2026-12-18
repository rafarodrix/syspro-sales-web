"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { aplicarLimite } from "@/lib/api-route";
import { normalizePresentationValue, validPresentationKey, parseScopedPresentationKey } from "@/lib/presentation-preferences";

import { temAcessoTodasEmpresas, temPermissao } from "@/lib/role-permissions";

type ReadResult = { ok: true; valor: string | null } | { ok: false };
type WriteResult = { ok: true; valor: string } | { ok: false; conflito?: true };
const duplicate = (erro: unknown) => typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002";

async function authorize(userId: string, key: string, operation: "read" | "write") {
  if (typeof key !== "string" || !validPresentationKey(key)) return false;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.id !== userId || aplicarLimite(`presentation:${operation}:${userId}`, 120, 60_000, "Muitas alterações de preferências.")) return false;
  const scoped = parseScopedPresentationKey(key);
  if (!scoped) return true;
  const role = session.user.role ?? "vendas";
  if (!temPermissao(role, "relatorios:visualizar")) return false;
  const count = await prisma.empresa.count({ where: {
    id: { in: scoped.companies }, ativa: true,
    ...(!temAcessoTodasEmpresas(role) ? { usuarios: { some: { userId } } } : {}),
  } });
  return count === scoped.companies.length;
}

export async function loadPresentationPreference(userId: string, key: string, legacy: string | null): Promise<ReadResult> {
  if (!await authorize(userId, key, "read")) return { ok: false };
  const where = { userId_tabela: { userId, tabela: key } };
  const read = async (): Promise<ReadResult> => {
    const registro = await prisma.preferenciaTabela.findUnique({ where });
    if (!registro) return { ok: true, valor: null };
    const valor = normalizePresentationValue(key, registro.configuracao);
    // A corrupt or unknown value is not a missing preference.
    return valor === registro.configuracao ? { ok: true, valor } : { ok: false };
  };
  const current = await read();
  if (!current.ok || current.valor !== null) return current;
  const valor = normalizePresentationValue(key, legacy);
  if (valor === null) return current;
  if (!await authorize(userId, key, "write")) return { ok: false };
  try {
    await prisma.preferenciaTabela.create({ data: { userId, tabela: key, configuracao: valor } });
    return { ok: true, valor };
  } catch (erro) {
    if (!duplicate(erro)) throw erro;
    return read(); // the existing server preference always wins migration races
  }
}

export async function savePresentationPreference(userId: string, key: string, value: string, expected: string | null): Promise<WriteResult> {
  if (!await authorize(userId, key, "write")) return { ok: false };
  const valor = normalizePresentationValue(key, value);
  if (valor === null || (expected !== null && normalizePresentationValue(key, expected) !== expected)) return { ok: false };
  if (expected === null) {
    try {
      await prisma.preferenciaTabela.create({ data: { userId, tabela: key, configuracao: valor } });
      return { ok: true, valor };
    } catch (erro) {
      if (duplicate(erro)) return { ok: false, conflito: true };
      throw erro;
    }
  }
  const result = await prisma.preferenciaTabela.updateMany({ where: { userId, tabela: key, configuracao: expected }, data: { configuracao: valor } });
  return result.count === 1 ? { ok: true, valor } : { ok: false, conflito: true };
}
