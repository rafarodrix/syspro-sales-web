import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }) });
  try {
    const dashboard=process.argv[2]==="create-dashboard"||process.argv[2]==="delete-dashboard";
    const cnpj = dashboard?"00000000000002":"00000000000001";
    if (process.argv[2] === "create"||process.argv[2]==="create-dashboard") {
      const empresa = await prisma.empresa.upsert({
        where: { cnpj },
        update: { ativa: true,...(dashboard?{sysproBaseUrl:"http://127.0.0.1:1"}:{}) },
        create: dashboard?{cnpj,razaoSocial:"Fixture E2E Dashboard",empresaCodigo:"99998",sysproBaseUrl:"http://127.0.0.1:1"}:{ cnpj, razaoSocial: "Fixture E2E Compras", empresaCodigo: "99999" },
      });
      console.log(empresa.id);
    } else if (process.argv[2] === "delete"||process.argv[2]==="delete-dashboard") {
      await prisma.empresa.deleteMany({ where: { cnpj } });
    } else {
      throw new Error("Operação de fixture inválida");
    }
  } finally { await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
