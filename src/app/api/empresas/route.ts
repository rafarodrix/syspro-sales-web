import { NextRequest, NextResponse } from "next/server";
import { aplicarLimite, autenticarApi, validarJson } from "@/lib/api-route";
import { prisma } from "@/lib/database";
import { invalidarCachesSyspro } from "@/lib/syspro-cache-policy";
import { cifrarTokenSyspro, chaveCredencialValida } from "@/lib/credencial-syspro";
import { empresaCreateSchema, empresaUpdateSchema, limitesEstoqueEmpresaSchema } from "@/lib/validations";

/**
 * A CONEXÃO (origem/DDNS e modo) é herdada do grupo corporativo e pode ser
 * sobrescrita na empresa. A CREDENCIAL é sempre por CNPJ e guardada cifrada em
 * `tokenCifrado` — não existe herança de token entre filiais.
 */
function erroCriptografia() {
  return NextResponse.json(
    { error: "SYSPRO_CREDENTIAL_KEY ausente ou inválida no servidor: não é possível gravar a credencial." },
    { status: 500 },
  );
}

export async function POST(request: NextRequest) {
  const autenticacao = await autenticarApi("empresas:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;
  const session = autenticacao.value;

  const limite = aplicarLimite(`empresas:post:${session.user.id}`, 30, 60_000, "Muitas requisições. Aguarde um momento.");
  if (limite) return limite;

  const json = await validarJson(request, empresaCreateSchema, "Dados da empresa inválidos.");
  if (!json.ok) return json.response;
  const {
    cnpj,
    razaoSocial,
    empresaCodigo,
    sysproBaseUrl,
    sysproUseIis,
    sysproToken,
    grupoId,
    baseUrlOverride,
    useIisOverride,
    coberturaCriticaDias,
    coberturaAtencaoDias,
    coberturaExcessoDias,
    coberturaCompraDias,
    grupoEstoquePadrao,
  } = json.value;

  const token = String(sysproToken ?? "").trim();
  if (token && !chaveCredencialValida()) return erroCriptografia();
  if (grupoId) {
    const grupo = await prisma.grupoSyspro.findUnique({ where: { id: grupoId }, select: { id: true } });
    if (!grupo) return NextResponse.json({ error: "Grupo corporativo não encontrado." }, { status: 404 });
  }

  try {
    const empresa = await prisma.$transaction(async tx => {
      const criada = await tx.empresa.create({
        data: {
          cnpj,
          razaoSocial,
          empresaCodigo,
          sysproBaseUrl: sysproBaseUrl ?? "http://localhost:8080",
          sysproUseIis,
          grupoId: grupoId ?? null,
          baseUrlOverride: baseUrlOverride ?? null,
          useIisOverride: useIisOverride ?? null,
          coberturaCriticaDias,
          coberturaAtencaoDias,
          coberturaExcessoDias,
          coberturaCompraDias,
          grupoEstoquePadrao,
        },
      });
      if (token) {
        await tx.empresa.update({
          where: { id: criada.id },
          data: { tokenCifrado: cifrarTokenSyspro(token, criada.id) },
        });
      }
      return criada;
    });
    invalidarCachesSyspro();
    return NextResponse.json({ empresa: { id: empresa.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Já existe uma filial cadastrada com este CNPJ." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Erro ao cadastrar empresa." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const autenticacao = await autenticarApi("empresas:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;

  const json = await validarJson(request, empresaUpdateSchema, "Dados inválidos para atualização.");
  if (!json.ok) return json.response;
  const {
    id,
    cnpj,
    razaoSocial,
    empresaCodigo,
    ativa,
    sysproBaseUrl,
    sysproUseIis,
    sysproToken,
    grupoId,
    baseUrlOverride,
    useIisOverride,
    coberturaCriticaDias,
    coberturaAtencaoDias,
    coberturaExcessoDias,
    coberturaCompraDias,
    grupoEstoquePadrao,
  } = json.value;

  const tokenInformado = sysproToken !== undefined;
  const tokenNovo = String(sysproToken ?? "").trim();
  if (tokenInformado && tokenNovo && !chaveCredencialValida()) return erroCriptografia();

  try {
    const resultado = await prisma.$transaction(async tx => {
      const existente = await tx.empresa.findUnique({ where: { id } });
      if (!existente) {
        return NextResponse.json({ error: "Empresa não encontrada." }, { status: 404 });
      }

      const limites = limitesEstoqueEmpresaSchema.safeParse({
        coberturaCriticaDias: coberturaCriticaDias ?? existente.coberturaCriticaDias,
        coberturaAtencaoDias: coberturaAtencaoDias ?? existente.coberturaAtencaoDias,
        coberturaExcessoDias: coberturaExcessoDias ?? existente.coberturaExcessoDias,
        coberturaCompraDias: coberturaCompraDias ?? existente.coberturaCompraDias,
      });
      if (!limites.success) {
        return NextResponse.json(
          { error: limites.error.issues[0]?.message ?? "Limites de estoque inválidos." },
          { status: 400 },
        );
      }

      // CNPJ duplicado em outra empresa?
      if (cnpj && cnpj !== existente.cnpj) {
        const duplicado = await tx.empresa.findFirst({
          where: { cnpj, id: { not: id } },
        });
        if (duplicado) {
          return NextResponse.json(
            { error: "Já existe outra filial cadastrada com este CNPJ." },
            { status: 409 },
          );
        }
      }

      if (grupoId) {
        const grupo = await tx.grupoSyspro.findUnique({ where: { id: grupoId }, select: { id: true } });
        if (!grupo) return NextResponse.json({ error: "Grupo corporativo não encontrado." }, { status: 404 });
      }

      await tx.empresa.update({
        where: { id },
        data: {
          ...(cnpj ? { cnpj } : {}),
          ...(razaoSocial !== undefined ? { razaoSocial } : {}),
          ...(empresaCodigo !== undefined ? { empresaCodigo } : {}),
          ...(ativa !== undefined ? { ativa } : {}),
          ...(sysproBaseUrl !== undefined ? { sysproBaseUrl } : {}),
          ...(sysproUseIis !== undefined ? { sysproUseIis } : {}),
          ...(grupoId !== undefined ? { grupoId } : {}),
          ...(baseUrlOverride !== undefined ? { baseUrlOverride } : {}),
          ...(useIisOverride !== undefined ? { useIisOverride } : {}),
          ...(tokenInformado ? { tokenCifrado: tokenNovo ? cifrarTokenSyspro(tokenNovo, id) : null, sysproToken: null } : {}),
          ...(coberturaCriticaDias !== undefined ? { coberturaCriticaDias } : {}),
          ...(coberturaAtencaoDias !== undefined ? { coberturaAtencaoDias } : {}),
          ...(coberturaExcessoDias !== undefined ? { coberturaExcessoDias } : {}),
          ...(coberturaCompraDias !== undefined ? { coberturaCompraDias } : {}),
          ...(grupoEstoquePadrao !== undefined ? { grupoEstoquePadrao } : {}),
        },
      });

      return NextResponse.json({ ok: true });
    });
    if (resultado.ok) invalidarCachesSyspro();
    return resultado;
  } catch {
    return NextResponse.json({ error: "Erro ao atualizar empresa." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const autenticacao = await autenticarApi("empresas:gerenciar", "Acesso restrito ao Administrador.");
  if (!autenticacao.ok) return autenticacao.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID da empresa é obrigatório." }, { status: 400 });
  }

  const existente = await prisma.empresa.findUnique({ where: { id } });
  if (!existente) {
    return NextResponse.json({ error: "Empresa não encontrada." }, { status: 404 });
  }

  try {
    await prisma.empresa.delete({ where: { id } });
    invalidarCachesSyspro();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erro ao remover empresa." }, { status: 500 });
  }
}
