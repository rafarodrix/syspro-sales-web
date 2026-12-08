import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { rotaInicialPermitida, temAcessoTodasEmpresas, temPermissao, type Permissao } from "@/lib/role-permissions";

const carregarContextoAutenticado = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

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

  return { session, userRole, isAdmin, empresas };
});

/** React cache é restrito à renderização da requisição, nunca compartilhado entre usuários. */
export async function requireAuth(permissao?: Permissao) {
  const contexto = await carregarContextoAutenticado();
  if (permissao && !temPermissao(contexto.userRole, permissao)) {
    redirect(rotaInicialPermitida(contexto.userRole));
  }
  return contexto;
}
