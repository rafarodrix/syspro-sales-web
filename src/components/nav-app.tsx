import { requireAuth } from "@/lib/server-auth";
import { AppShell } from "@/components/app-shell";

export async function NavApp({
  empresaSelecionada,
  children,
}: {
  empresaSelecionada?: string;
  children?: React.ReactNode;
}) {
  const { session, userRole, empresas } = await requireAuth();

  return (
    <AppShell
      key={session.user.id}
      userId={session.user.id}
      userName={session.user.name}
      userRole={userRole}
      empresas={empresas.map(({ id, cnpj, razaoSocial }) => ({ id, cnpj, razaoSocial }))}
      empresaSelecionada={empresaSelecionada}
    >
      {children}
    </AppShell>
  );
}
