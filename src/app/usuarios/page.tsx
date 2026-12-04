import { PageHeader } from "@/components/ui/page-header";
import { NavApp } from "@/components/nav-app";
import { UsuariosClient } from "@/components/usuarios-client";
import { prisma } from "@/lib/database";
import { requireAuth } from "@/lib/server-auth";

export default async function UsuariosPage() {
  await requireAuth("usuarios:gerenciar");

  const [usuarios, empresas] = await Promise.all([
    prisma.user.findMany({
      include: { empresas: { include: { empresa: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.empresa.findMany({ orderBy: { razaoSocial: "asc" } }),
  ]);

  return (
    <NavApp>
      <div className="space-y-6">
        <PageHeader titulo="Usuários" meta="Contas, perfis e acesso às empresas." />
        <UsuariosClient
          usuarios={usuarios.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            emailVerified: u.emailVerified,
            empresas: u.empresas.map((ue) => ({
              empresaId: ue.empresaId,
              cnpj: ue.empresa.cnpj,
              razaoSocial: ue.empresa.razaoSocial,
            })),
          }))}
          empresas={empresas.map((e) => ({
            id: e.id,
            cnpj: e.cnpj,
            razaoSocial: e.razaoSocial,
          }))}
        />
      </div>
    </NavApp>
  );
}
