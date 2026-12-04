import { NextRequest, NextResponse } from "next/server";
import { aplicarLimite, autenticarApi, validarJson } from "@/lib/api-route";
import { prisma } from "@/lib/database";
import { limparCacheVendas } from "@/lib/sales-service";
import { ConflitoCredenciaisServidor, mesmoServidor, tokenDoServidor } from "@/lib/servidor-syspro";
import { empresaCreateSchema, empresaUpdateSchema, limitesEstoqueEmpresaSchema } from "@/lib/validations";

/** O token pertence ao servidor Syspro: todas as filiais da mesma origem o compartilham. */
async function filiaisDoServidor(tx: Pick<typeof prisma, "empresa">, origem: { baseUrl?: string | null; useIis?: boolean | null }) {
  const todas = await tx.empresa.findMany({
    select: { id: true, sysproBaseUrl: true, sysproUseIis: true, sysproToken: true },
  });
  return todas.filter((empresa) =>
    mesmoServidor({ baseUrl: empresa.sysproBaseUrl, useIis: empresa.sysproUseIis }, origem));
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
    coberturaCriticaDias,
    coberturaAtencaoDias,
    coberturaExcessoDias,
    coberturaCompraDias,
    grupoEstoquePadrao,
  } = json.value;

  try {
    const empresa = await prisma.$transaction(async tx => {
      const irmaos = await filiaisDoServidor(tx, { baseUrl: sysproBaseUrl, useIis: sysproUseIis });
      const tokenServidor = tokenDoServidor(sysproToken, irmaos);
      const criada = await tx.empresa.create({
        data: {
          cnpj,
          razaoSocial,
          empresaCodigo,
          sysproBaseUrl,
          sysproUseIis,
          sysproToken: tokenServidor,
          coberturaCriticaDias,
          coberturaAtencaoDias,
          coberturaExcessoDias,
          coberturaCompraDias,
          grupoEstoquePadrao,
        },
      });
      if (tokenServidor && irmaos.length > 0) {
        await tx.empresa.updateMany({
          where: { id: { in: irmaos.map((item) => item.id) } },
          data: { sysproToken: tokenServidor },
        });
      }
      return criada;
    });
    limparCacheVendas();
    return NextResponse.json({ empresa: { id: empresa.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof ConflitoCredenciaisServidor) return NextResponse.json({ error: error.message }, { status: 409 });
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
    coberturaCriticaDias,
    coberturaAtencaoDias,
    coberturaExcessoDias,
    coberturaCompraDias,
    grupoEstoquePadrao,
  } = json.value;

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

      // O token vale para o servidor: ao salvar aqui, replica nas outras filiais
      // da mesma origem para não deixar uma filial autenticada e outra não.
      const tokenInformado = sysproToken !== undefined;
    
      const origemFinal = {
        baseUrl: sysproBaseUrl ?? existente.sysproBaseUrl,
        useIis: sysproUseIis ?? existente.sysproUseIis,
      };
      const irmaos = (await filiaisDoServidor(tx, origemFinal)).filter((item) => item.id !== id);

      const mudouServidor = !mesmoServidor({ baseUrl: existente.sysproBaseUrl, useIis: existente.sysproUseIis }, origemFinal);
      const tokenServidor = tokenInformado ? (String(sysproToken ?? "").trim() || null) : mudouServidor ? tokenDoServidor(null, irmaos) : existente.sysproToken;

      await tx.empresa.update({
        where: { id },
        data: {
          ...(cnpj ? { cnpj } : {}),
          ...(razaoSocial !== undefined ? { razaoSocial } : {}),
          ...(empresaCodigo !== undefined ? { empresaCodigo } : {}),
          ...(ativa !== undefined ? { ativa } : {}),
          ...(sysproBaseUrl !== undefined ? { sysproBaseUrl } : {}),
          ...(sysproUseIis !== undefined ? { sysproUseIis } : {}),
          sysproToken: tokenServidor,
          ...(coberturaCriticaDias !== undefined ? { coberturaCriticaDias } : {}),
          ...(coberturaAtencaoDias !== undefined ? { coberturaAtencaoDias } : {}),
          ...(coberturaExcessoDias !== undefined ? { coberturaExcessoDias } : {}),
          ...(coberturaCompraDias !== undefined ? { coberturaCompraDias } : {}),
          ...(grupoEstoquePadrao !== undefined ? { grupoEstoquePadrao } : {}),
        },
      });

      // Limpar o token também precisa valer para o servidor inteiro.
      if (tokenInformado && irmaos.length > 0) {
        await tx.empresa.updateMany({
          where: { id: { in: irmaos.map((item) => item.id) } },
          data: { sysproToken: tokenServidor },
        });
      }

      return NextResponse.json({ ok: true });
    });
    if (resultado.ok) limparCacheVendas();
    return resultado;
  } catch (error) {
    if (error instanceof ConflitoCredenciaisServidor) return NextResponse.json({ error: error.message }, { status: 409 });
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
    limparCacheVendas();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erro ao remover empresa." }, { status: 500 });
  }
}
