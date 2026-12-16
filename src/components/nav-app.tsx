import { requireAuth } from "@/lib/server-auth";
import { AppShell } from "@/components/app-shell";
import { prisma } from "@/lib/database";

export async function NavApp({
  empresaSelecionada,
  children,
}: {
  empresaSelecionada?: string;
  children?: React.ReactNode;
}) {
  const { session, userRole, empresas } = await requireAuth();

  const workspace = await prisma.user.findUnique({ where: { id: session.user.id }, select: { workspaceSidebarCollapsed: true, workspaceReportsExpanded: true } });

  return (
    <AppShell
      key={session.user.id}
      userId={session.user.id}
      userName={session.user.name}
      userRole={userRole}
      workspaceInicial={workspace ?? { workspaceSidebarCollapsed: false, workspaceReportsExpanded: true }}
      empresas={empresas.map(({ id, cnpj, razaoSocial, grupo }) => ({ id, cnpj, razaoSocial, grupoId: grupo?.id, grupoNome: grupo?.nome }))}
      empresaSelecionada={empresaSelecionada}
    >
      {children}
    </AppShell>
  );
}
