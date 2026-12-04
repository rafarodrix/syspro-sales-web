import { PageHeader } from "@/components/ui/page-header";
import { NavApp } from "@/components/nav-app";
import { UsuariosClient } from "@/components/usuarios-client";
import { prisma } from "@/lib/database";
import { requireAuth } from "@/lib/server-auth";

export default async function UsuariosPage() {
  await requireAuth("usuarios:gerenciar");

  const [usuarios, empresas] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, emailVerified: true, empresas: { select: { empresaId: true, empresa: { select: { cnpj: true, razaoSocial: true } } } } },
      orderBy: { name: "asc" },
    }),
    prisma.empresa.findMany({ select: { id: true, cnpj: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } }),
  ]);

  return (
    <NavApp>
      <div className="min-w-0 space-y-4">
        <PageHeader titulo="Usuários" />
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
