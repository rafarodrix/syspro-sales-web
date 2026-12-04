-- Expansão sem remoção de dados. O preenchimento será uma etapa operacional separada.
CREATE TABLE "SysproServer" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "nome" TEXT NOT NULL,
  "baseUrl" TEXT NOT NULL,
  "useIis" BOOLEAN NOT NULL DEFAULT false,
  "tokenCifrado" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "SysproServer_baseUrl_useIis_key" ON "SysproServer"("baseUrl", "useIis");
ALTER TABLE "Empresa" ADD COLUMN "sysproServerId" TEXT REFERENCES "SysproServer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Empresa_sysproServerId_idx" ON "Empresa"("sysproServerId");
