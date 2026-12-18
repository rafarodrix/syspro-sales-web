import "server-only";
import { cookies } from "next/headers";
import { obterContextoAutenticado } from "@/lib/server-auth";
import { prisma } from "@/lib/database";
import { COOKIE_MODO_VISITANTE, SYSTEM_SETTINGS_ID, validarModo, validarPaleta, validarBase, type Aparencia } from "@/lib/appearance";

export async function carregarAparencia(): Promise<{ usuarioId: string | null; escopoConsultas: string | null; aparencia: Aparencia }> {
  const [contexto, settings] = await Promise.all([
    obterContextoAutenticado(),
    prisma.systemSettings.findUnique({ where: { id: SYSTEM_SETTINGS_ID }, select: { appearancePalette: true, appearanceBase: true } }),
  ]);
  const paleta = validarPaleta(settings?.appearancePalette);
  const base = validarBase(settings?.appearanceBase);
  if (contexto) {
    const {session,escopoConsultas}=contexto;
    const usuario = await prisma.user.findUnique({ where: { id: session.user.id }, select: { appearanceMode: true } });
    return { usuarioId: session.user.id, escopoConsultas, aparencia: { modo: validarModo(usuario?.appearanceMode), paleta, base } };
  }
  return { usuarioId: null, escopoConsultas: null, aparencia: { modo: validarModo((await cookies()).get(COOKIE_MODO_VISITANTE)?.value), paleta, base } };
}
