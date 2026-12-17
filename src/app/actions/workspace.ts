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

const atalhosKey = "workspace:report-shortcuts:v1";
const idsSchema = z.array(z.string().min(1).max(80)).max(12);
const atalhosSchema = z.object({favoritos:idsSchema}).strict();

export async function carregarFavoritos(contaEsperada: string): Promise<{ok:true; favoritos:string[]; existe:boolean}|{ok:false}> {
  const session = await auth.api.getSession({headers:await headers()});
  if (!session || session.user.id !== contaEsperada || aplicarLimite(`workspace:read:${contaEsperada}`,120,60_000,"Muitas consultas.")) return {ok:false};
  const registro = await prisma.preferenciaTabela.findUnique({where:{userId_tabela:{userId:contaEsperada,tabela:atalhosKey}}});
  if (!registro) return {ok:true,favoritos:[],existe:false};
  try {
    const parsed = atalhosSchema.safeParse(JSON.parse(registro.configuracao));
    return parsed.success ? {ok:true,favoritos:parsed.data.favoritos,existe:true} : {ok:false};
  } catch { return {ok:false}; }
}

export async function salvarFavoritos(contaEsperada: string, favoritos: unknown): Promise<boolean> {
  const parsed = idsSchema.safeParse(favoritos);
  const session = await auth.api.getSession({headers:await headers()});
  if (!parsed.success || !session || session.user.id !== contaEsperada || aplicarLimite(`workspace:write:${contaEsperada}`,120,60_000,"Muitas alterações.")) return false;
  const { itensRelatorios } = await import("@/lib/navigation");
  const { temPermissao } = await import("@/lib/role-permissions");
  const usuario = await prisma.user.findUnique({where:{id:contaEsperada},select:{role:true}});
  if (!usuario) return false;
  const permitidos = new Set(itensRelatorios.filter(item=>temPermissao(usuario.role,item.permissao)).map(item=>item.id));
  const configuracao = JSON.stringify({favoritos:[...new Set(parsed.data)].filter(id=>permitidos.has(id))});
  await prisma.preferenciaTabela.upsert({where:{userId_tabela:{userId:contaEsperada,tabela:atalhosKey}},create:{userId:contaEsperada,tabela:atalhosKey,configuracao},update:{configuracao}});
  return true;
}
