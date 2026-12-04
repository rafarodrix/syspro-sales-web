import "server-only";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { COOKIE_MODO_VISITANTE, SYSTEM_SETTINGS_ID, validarModo, validarPaleta, validarBase, type Aparencia } from "@/lib/appearance";

export async function carregarAparencia(): Promise<{ usuarioId: string | null; aparencia: Aparencia }> {
  const [session, settings] = await Promise.all([
    auth.api.getSession({ headers: await headers() }),
    prisma.systemSettings.findUnique({ where: { id: SYSTEM_SETTINGS_ID }, select: { appearancePalette: true, appearanceBase: true } }),
  ]);
  const paleta = validarPaleta(settings?.appearancePalette);
  const base = validarBase(settings?.appearanceBase);
  if (session) {
    const usuario = await prisma.user.findUnique({ where: { id: session.user.id }, select: { appearanceMode: true } });
    return { usuarioId: session.user.id, aparencia: { modo: validarModo(usuario?.appearanceMode), paleta, base } };
  }
  return { usuarioId: null, aparencia: { modo: validarModo((await cookies()).get(COOKIE_MODO_VISITANTE)?.value), paleta, base } };
}
