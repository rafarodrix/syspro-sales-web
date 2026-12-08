-- Grupo corporativo Syspro: a conexão (origem + modo) é herdada; a credencial segue por CNPJ.
-- Expansão sem remoção de dados: sysproToken continua válido até a contração.
CREATE TABLE "GrupoSyspro" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "nome" TEXT NOT NULL,
  "baseUrl" TEXT NOT NULL,
  "useIis" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "GrupoSyspro_baseUrl_useIis_key" ON "GrupoSyspro"("baseUrl","useIis");

ALTER TABLE "Empresa" ADD COLUMN "tokenCifrado" TEXT;
ALTER TABLE "Empresa" ADD COLUMN "grupoId" TEXT REFERENCES "GrupoSyspro"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Empresa" ADD COLUMN "baseUrlOverride" TEXT;
ALTER TABLE "Empresa" ADD COLUMN "useIisOverride" BOOLEAN;

CREATE INDEX "Empresa_grupoId_idx" ON "Empresa"("grupoId");
