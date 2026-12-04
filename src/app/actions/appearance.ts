"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { temPermissao } from "@/lib/role-permissions";
import { MODOS, PALETAS, BASES, COOKIE_MODO_VISITANTE, SYSTEM_SETTINGS_ID } from "@/lib/appearance";

export async function salvarModo(modo: string, contaEsperada: string | null): Promise<boolean> {
  if (!MODOS.some(m => m === modo)) return false;
  const session = await auth.api.getSession({ headers: await headers() });
  const usuarioId = session?.user.id ?? null;
  if (usuarioId !== contaEsperada) return false;
  if (usuarioId) {
    await prisma.user.update({ where: { id: usuarioId }, data: { appearanceMode: modo } });
  } else {
    (await cookies()).set(COOKIE_MODO_VISITANTE, modo, { httpOnly: true, sameSite: "lax", secure: process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false, path: "/", maxAge: 31536000 });
  }
  revalidatePath("/", "layout");
  return true;
}

export async function salvarAparenciaInstitucional(paleta: string, base: string): Promise<boolean> {
  if (!PALETAS.some(p => p.id === paleta) || !BASES.some(b => b.id === base)) return false;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !temPermissao(session.user.role, "configuracoes:gerenciar")) return false;
  await prisma.systemSettings.upsert({
    where: { id: SYSTEM_SETTINGS_ID },
    create: { id: SYSTEM_SETTINGS_ID, appearancePalette: paleta, appearanceBase: base },
    update: { appearancePalette: paleta, appearanceBase: base },
  });
  revalidatePath("/", "layout");
  return true;
}
