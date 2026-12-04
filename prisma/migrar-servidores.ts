import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { planejarMigracaoServidores } from "../src/lib/servidor-migracao";
import { cifrarCredencial, decifrarCredencial, validarChaveCredencial } from "../src/lib/credencial-syspro";

loadEnvConfig(process.cwd());

async function executar() {
  if (!process.env.DATABASE_URL) throw new Error("Informe DATABASE_URL explicitamente.");
  const aplicar = process.argv.includes("--apply");
  if (aplicar && process.env.SYSPRO_MIGRATION_CONFIRMED !== "yes") {
    throw new Error("Confirme backup e parada dos escritores com SYSPRO_MIGRATION_CONFIRMED=yes.");
  }
  const { prisma } = await import("../src/lib/database");
  try {
    const select = { id: true, sysproBaseUrl: true, sysproUseIis: true, sysproToken: true, sysproServerId: true } as const;
    if (!aplicar) {
      const plano = planejarMigracaoServidores(await prisma.empresa.findMany({ select }));
      console.log(JSON.stringify(plano, null, 2));
      if (plano.bloqueada) process.exitCode = 2;
      return;
    }
    validarChaveCredencial();
    const resultado = await prisma.$transaction(async tx => {
      const empresas = await tx.empresa.findMany({ select });
      const plano = planejarMigracaoServidores(empresas);
      if (plano.bloqueada) throw new Error("Pré-validação bloqueada. Execute servers:preflight.");
      const porId = new Map(empresas.map(e => [e.id, e]));
      let criados = 0;
      let vinculados = 0;
      for (const grupo of plano.servidores) {
        const primeira = porId.get(grupo.empresas[0])!;
        const token = primeira.sysproToken?.trim() || null;
        let servidor = await tx.sysproServer.findUnique({ where: { baseUrl_useIis: { baseUrl: grupo.origem, useIis: grupo.useIis } } });
        if (!servidor) {
          const id = randomUUID();
          servidor = await tx.sysproServer.create({ data: { id, nome: grupo.origem, baseUrl: grupo.origem, useIis: grupo.useIis, tokenCifrado: token ? cifrarCredencial(token, id) : null } });
          criados++;
        } else {
          const tokenExistente = servidor.tokenCifrado ? decifrarCredencial(servidor.tokenCifrado, servidor.id) : null;
          if (tokenExistente !== token) throw new Error("Servidor de destino possui credencial diferente. Migração interrompida.");
        }
        for (const id of grupo.empresas) {
          const empresa = porId.get(id)!;
          if (empresa.sysproServerId && empresa.sysproServerId !== servidor.id) throw new Error("Empresa já vinculada a outro servidor.");
          if (!empresa.sysproServerId) {
            await tx.empresa.update({ where: { id }, data: { sysproServerId: servidor.id } });
            vinculados++;
          }
        }
      }
      if (await tx.empresa.count({ where: { sysproServerId: null } })) throw new Error("Existem empresas sem vínculo.");
      return { criados, vinculados, totalEmpresas: empresas.length };
    }, { timeout: 60000 });
    console.log(JSON.stringify(resultado));
  } finally {
    await prisma.$disconnect();
  }
}

executar().catch(() => {
  console.error("Migração não concluída. Verifique configuração, chave, pré-validação e estado dos vínculos. Nenhuma credencial será exibida.");
  process.exitCode = 1;
});
