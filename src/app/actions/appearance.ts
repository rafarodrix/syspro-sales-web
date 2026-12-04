"use server";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { MODOS, PALETAS, COOKIE_APARENCIA_VISITANTE, type Aparencia } from "@/lib/appearance";

export async function salvarAparencia(valor: Aparencia, contaEsperada: string | null): Promise<boolean> {
  if (!valor || !MODOS.some(m => m === valor.modo) || !PALETAS.some(p => p.id === valor.paleta)) return false;
  const session = await auth.api.getSession({ headers: await headers() });
  const usuarioId = session?.user.id ?? null;
  if (usuarioId !== contaEsperada) return false;
  if (usuarioId) {
    await prisma.user.update({ where: { id: usuarioId }, data: { appearanceMode: valor.modo, appearancePalette: valor.paleta } });
  } else {
    await (await cookies()).set(COOKIE_APARENCIA_VISITANTE, JSON.stringify({ modo: valor.modo, paleta: valor.paleta }), { httpOnly: true, sameSite: "lax", secure: process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false, path: "/", maxAge: 31536000 });
  }
  return true;
}
