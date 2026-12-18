import "server-only";
import { cache } from "react";
import { escopoConsultasAutorizadas } from "@/lib/query-session-scope";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { rotaInicialPermitida, temAcessoTodasEmpresas, temPermissao, type Permissao } from "@/lib/role-permissions";

export const obterContextoAutenticado = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const userRole = session.user.role ?? "vendas";

  const isAdmin = temAcessoTodasEmpresas(userRole);
  const empresas = await prisma.empresa.findMany({
    include: { grupo: true },
    where: isAdmin
      ? { ativa: true }
      : {
          ativa: true,
          usuarios: { some: { userId: session.user.id } },
        },
    orderBy: { razaoSocial: "asc" },
  });

  // Uma seleção de empresa ou rota não muda a autorização. Credenciais e
  // revisões de configuração nunca saem do servidor; o cliente recebe só o hash.
  const escopoConsultas = escopoConsultasAutorizadas(session.session.id,session.user.id,userRole,empresas);
  return { session, userRole, isAdmin, empresas, escopoConsultas };
});

/** React cache é restrito à renderização da requisição, nunca compartilhado entre usuários. */
export async function requireAuth(permissao?: Permissao) {
  const contexto = await obterContextoAutenticado();
  if (!contexto) redirect("/login");
  if (permissao && !temPermissao(contexto.userRole, permissao)) {
    redirect(rotaInicialPermitida(contexto.userRole));
  }
  return contexto;
}
