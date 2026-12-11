/**
 * Backfill dos grupos corporativos Syspro.
 *
 * - Agrupa as empresas por (origem, modo) em GrupoSyspro.
 * - Vincula cada empresa ao grupo (Empresa.grupoId).
 * - Cifra o token atual em Empresa.tokenCifrado (AAD = id da empresa).
 * - Mantém Empresa.sysproToken intacto até a contração.
 *
 * Uso:
 *   npm run groups:preflight     → só relatório, não escreve
 *   SYSPRO_MIGRATION_CONFIRMED=yes npm run groups:migrate
 *
 * Pré-requisito: SYSPRO_CREDENTIAL_KEY com 32 bytes em hexadecimal.
 */
import { prisma } from "../src/lib/database";
import { cifrarTokenSyspro, chaveCredencialValida, impressaoDoToken } from "../src/lib/credencial-syspro";

const aplicar = process.argv.includes("--apply");
const confirmado = process.env.SYSPRO_MIGRATION_CONFIRMED === "yes";

/** Nome sugerido a partir do host e da razão social (o nome é livre e editável). */
function nomeSugerido(host: string, razoes: string[]): string {
  const primeira = razoes[0]?.split(" - ")[0]?.trim();
  if (primeira) return primeira.replace(/\s+/g, " ");
  return host.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
}

async function main() {
  if (!chaveCredencialValida()) {
    console.error("SYSPRO_CREDENTIAL_KEY ausente ou fora do padrão (64 caracteres hexadecimais).");
    process.exit(1);
  }
  if (aplicar && !confirmado) {
    console.error("Defina SYSPRO_MIGRATION_CONFIRMED=yes para escrever no banco.");
    process.exit(1);
  }

  const empresas = await prisma.empresa.findMany({ orderBy: { razaoSocial: "asc" } });
  const grupos = new Map<string, { baseUrl: string; useIis: boolean; empresas: typeof empresas }>();

  for (const empresa of empresas) {
    const baseUrl = String(empresa.sysproBaseUrl ?? "").trim();
    if (!baseUrl) continue;
    const chave = `${baseUrl}|${empresa.sysproUseIis ? "iis" : "direto"}`;
    const atual = grupos.get(chave) ?? { baseUrl, useIis: Boolean(empresa.sysproUseIis), empresas: [] };
    atual.empresas.push(empresa);
    grupos.set(chave, atual);
  }

  console.log(`empresas=${empresas.length} grupos=${grupos.size} aplicar=${aplicar}`);
  let criados = 0;
  let vinculadas = 0;
  let cifradas = 0;

  for (const grupo of grupos.values()) {
    const host = grupo.baseUrl.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
    const nome = nomeSugerido(host, grupo.empresas.map((e) => e.razaoSocial));
    console.log(`\n[grupo] ${nome} · ${grupo.baseUrl} · ${grupo.useIis ? "IIS" : "direto"} · ${grupo.empresas.length} empresa(s)`);

    const registro = aplicar
      ? await prisma.grupoSyspro.upsert({
          where: { baseUrl_useIis: { baseUrl: grupo.baseUrl, useIis: grupo.useIis } },
          create: { nome, baseUrl: grupo.baseUrl, useIis: grupo.useIis },
          update: {},
        })
      : null;
    if (registro) criados += 1;

    for (const empresa of grupo.empresas) {
      const token = String(empresa.sysproToken ?? "").trim();
      console.log(`   - ${empresa.razaoSocial.slice(0, 40).padEnd(40)} CNPJ ${empresa.cnpj} token#${impressaoDoToken(token) || "sem-token"}`);
      if (!aplicar || !registro) continue;

      const dados: Record<string, unknown> = { grupoId: registro.id };
      if (token && !empresa.tokenCifrado) {
        dados.tokenCifrado = cifrarTokenSyspro(token, empresa.id);
        cifradas += 1;
      }
      await prisma.empresa.update({ where: { id: empresa.id }, data: dados });
      vinculadas += 1;
    }
  }

  if (!aplicar) {
    console.log("\nPré-visualização: nada foi escrito. Rode com --apply e SYSPRO_MIGRATION_CONFIRMED=yes.");
  } else {
    console.log(`\nOK: grupos=${criados} empresas vinculadas=${vinculadas} tokens cifrados=${cifradas}`);
  }
  await prisma.$disconnect();
}

main().catch(async (erro) => {
  console.error("FALHOU:", erro instanceof Error ? erro.message : erro);
  await prisma.$disconnect();
  process.exit(1);
});
