import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { aplicarLimite } from "@/lib/api-route";
import { temAcessoTodasEmpresas } from "@/lib/role-permissions";
import { resolverConfiguracaoSyspro } from "@/lib/config-syspro";
import { sanitizarSysproUrl } from "@/lib/validations";
import { circuitoSyspro } from "@/lib/syspro-circuit-breaker";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const limite = aplicarLimite(`health:${session.user.id}`, 30, 60000, "Muitas consultas.");
  if (limite) return limite;
  const empresas = await prisma.empresa.findMany({
    where: { ativa: true, ...(temAcessoTodasEmpresas(session.user.role) ? {} : { usuarios: { some: { userId: session.user.id } } }) },
    include: { grupo: true },
  });
  const estados = empresas.map(empresa => {
    const cfg = resolverConfiguracaoSyspro(empresa);
    let status: "nao-verificado" | "indisponivel" | "credencial" | "configuracao" = "nao-verificado";
    if (cfg.fonteToken === "invalido" || cfg.fonteToken === "legado") status = "credencial";
    else {
      try {
        if (circuitoSyspro.indisponivel(sanitizarSysproUrl(cfg.baseUrl))) status = "indisponivel";
      } catch { status = "configuracao"; }
    }
    return { id: empresa.id, status };
  });
  return NextResponse.json({ estados }, { headers: { "Cache-Control": "private, no-store" } });
}
