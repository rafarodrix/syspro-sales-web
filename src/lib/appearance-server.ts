import "server-only";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { APARENCIA_PADRAO, COOKIE_APARENCIA_VISITANTE, validarModo, validarPaleta, type Aparencia } from "@/lib/appearance";

export async function carregarAparencia(): Promise<{ usuarioId: string | null; aparencia: Aparencia }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) {
    const usuario = await prisma.user.findUnique({ where: { id: session.user.id }, select: { appearanceMode: true, appearancePalette: true } });
    return { usuarioId: session.user.id, aparencia: { modo: validarModo(usuario?.appearanceMode), paleta: validarPaleta(usuario?.appearancePalette) } };
  }
  try {
    const valor = JSON.parse((await cookies()).get(COOKIE_APARENCIA_VISITANTE)?.value ?? "null");
    return { usuarioId: null, aparencia: { modo: validarModo(valor?.modo), paleta: validarPaleta(valor?.paleta) } };
  } catch { return { usuarioId: null, aparencia: APARENCIA_PADRAO }; }
}
