"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { aplicarLimite } from "@/lib/api-route";

const schema = z.object({
  workspaceSidebarCollapsed: z.boolean().optional(),
  workspaceReportsExpanded: z.boolean().optional(),
}).strict().refine(v => Object.keys(v).length > 0);

export async function salvarWorkspace(contaEsperada: string, alteracao: unknown): Promise<boolean> {
  const parsed = schema.safeParse(alteracao);
  if (!parsed.success) return false;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.id !== contaEsperada) return false;
  if (aplicarLimite(`workspace:write:${session.user.id}`, 120, 60_000, "Muitas alterações.")) return false;
  await prisma.user.update({ where: { id: session.user.id }, data: parsed.data });
  return true;
}
