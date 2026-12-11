import { prisma } from "../src/lib/database";
import { cifrarTokenSyspro, decifrarTokenSyspro, chaveCredencialValida } from "../src/lib/credencial-syspro";

async function main() {
  const aplicar = process.argv.includes("--apply");
  if (aplicar && process.env.SYSPRO_MIGRATION_CONFIRMED !== "yes") throw new Error("Confirmação explícita necessária.");
  const resultado = await prisma.$transaction(async tx => {
    const empresas = await tx.empresa.findMany({ select: { id: true, sysproToken: true, tokenCifrado: true } });
    if (empresas.some(e => e.sysproToken?.trim() || e.tokenCifrado?.trim()) && !chaveCredencialValida()) throw new Error("Chave de credenciais ausente ou inválida.");
    let migradas = 0;
    for (const e of empresas) {
      const legado = e.sysproToken?.trim();
      let envelope = e.tokenCifrado?.trim();
      if (envelope) {
        // Never replace an invalid envelope with a plaintext fallback.
        decifrarTokenSyspro(envelope, e.id);
      } else if (legado) {
        envelope = cifrarTokenSyspro(legado, e.id);
        if (decifrarTokenSyspro(envelope, e.id) !== legado) throw new Error("Falha na verificação da credencial.");
      }
      if (e.sysproToken !== null) {
        migradas++;
        if (aplicar) await tx.empresa.update({ where: { id: e.id }, data: { tokenCifrado: envelope || null, sysproToken: null } });
      }
    }
    return { empresas: empresas.length, migradas, aplicar };
  }, { timeout: 120000 });
  console.log(JSON.stringify(resultado));
}
main().catch(() => { console.error("Contração bloqueada: verifique chave, envelopes e banco. Nenhuma alteração parcial foi aplicada."); process.exitCode = 1; }).finally(() => prisma.$disconnect());
