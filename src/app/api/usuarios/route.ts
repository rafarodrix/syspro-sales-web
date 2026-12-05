import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { aplicarLimite, autenticarApi, validarJson } from "@/lib/api-route";
import { prisma } from "@/lib/database";
import { hashPassword } from "better-auth/crypto";
import { usuarioCreateSchema, usuarioUpdateSchema } from "@/lib/validations";
import { serializarPerfis, temAcessoTodasEmpresas } from "@/lib/role-permissions";

class UltimoAdministradorError extends Error {
  constructor() { super("Mantenha pelo menos um administrador no sistema."); }
}

export async function POST(request: NextRequest) {
  const autenticacao = await autenticarApi("usuarios:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;
  const session = autenticacao.value;

  const limite = aplicarLimite(`usuarios:post:${session.user.id}`, 30, 60_000, "Muitas requisições. Aguarde um momento.");
  if (limite) return limite;

  const json = await validarJson(request, usuarioCreateSchema, "Dados de usuário inválidos.");
  if (!json.ok) return json.response;
  const { name, email, password, roles } = json.value;
  const role = serializarPerfis(roles);

  const existente = await prisma.user.findUnique({ where: { email } });
  if (existente) {
    return NextResponse.json(
      { error: "Já existe usuário cadastrado com este e-mail." },
      { status: 409 },
    );
  }

  const criado = await auth.api.signUpEmail({
    body: { name, email, password },
  });
  if (!criado?.user) {
    return NextResponse.json(
      { error: "Falha ao registrar usuário no sistema de autenticação." },
      { status: 500 },
    );
  }

  await prisma.user.update({
    where: { id: criado.user.id },
    data: { role, emailVerified: true },
  });

  return NextResponse.json({ ok: true, user: { ...criado.user, role } }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const autenticacao = await autenticarApi("usuarios:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;

  const json = await validarJson(request, usuarioUpdateSchema, "Dados inválidos para atualização.");
  if (!json.ok) return json.response;
  const { id, roles, name, email, password } = json.value;

  const usuarioExistente = await prisma.user.findUnique({ where: { id } });
  if (!usuarioExistente) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  const dataToUpdate: { role?: string; name?: string; email?: string } = {};

  if (roles && serializarPerfis(roles) !== usuarioExistente.role) {
    dataToUpdate.role = serializarPerfis(roles);
  }

  if (name) {
    dataToUpdate.name = name;
  }

  if (email && email !== usuarioExistente.email) {
    const outroComMesmoEmail = await prisma.user.findUnique({ where: { email } });
    if (outroComMesmoEmail) {
      return NextResponse.json({ error: "Já existe outro usuário cadastrado com este e-mail." }, { status: 409 });
    }
    dataToUpdate.email = email;
  }

  try {
    const hashedPassword = password ? await hashPassword(password) : null;
    await prisma.$transaction(async (tx) => {
      const atual = await tx.user.findUnique({ where: { id }, select: { role: true } });
      if (!atual) throw new Error("Usuário não encontrado.");
      if (roles) dataToUpdate.role = serializarPerfis(roles);
      if (dataToUpdate.role === atual.role) delete dataToUpdate.role;
      await tx.user.update({ where: { id }, data: dataToUpdate });
      if (temAcessoTodasEmpresas(atual.role) && dataToUpdate.role !== undefined && !temAcessoTodasEmpresas(dataToUpdate.role)) {
        const restantes = await tx.user.findMany({ select: { role: true } });
        if (!restantes.some(u => temAcessoTodasEmpresas(u.role))) throw new UltimoAdministradorError();
      }
      if (hashedPassword !== null) {
        const contas = await tx.account.updateMany({
          where: { userId: id, providerId: "credential" },
          data: { password: hashedPassword },
        });
        if (contas.count !== 1) throw new Error("Conta de credencial inválida.");
      }
      if (hashedPassword !== null || dataToUpdate.role !== undefined || dataToUpdate.email !== undefined) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UltimoAdministradorError) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json(
      { error: "Erro ao atualizar usuário." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const autenticacao = await autenticarApi("usuarios:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;
  const session = autenticacao.value;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "ID do usuário não informado." }, { status: 400 });
  }

  if (id === session.user.id) {
    return NextResponse.json({ error: "Você não pode excluir sua própria conta." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async tx => {
      const removido = await tx.user.delete({ where: { id } });
      if (temAcessoTodasEmpresas(removido.role)) {
        const restantes = await tx.user.findMany({ select: { role: true } });
        if (!restantes.some(u => temAcessoTodasEmpresas(u.role))) throw new UltimoAdministradorError();
      }
    });
    return NextResponse.json({ ok: true, message: "Usuário excluído com sucesso." });
  } catch (error) {
    if (error instanceof UltimoAdministradorError) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json({ error: "Erro ao excluir usuário." }, { status: 500 });
  }
}
