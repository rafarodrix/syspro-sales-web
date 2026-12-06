CREATE TABLE "OportunidadeAcompanhamento" (
 "id" TEXT NOT NULL PRIMARY KEY, "empresaId" TEXT NOT NULL, "sinal" TEXT NOT NULL, "recorte" TEXT NOT NULL,
 "estado" TEXT NOT NULL DEFAULT 'pendente', "observacao" TEXT NOT NULL DEFAULT '', "versao" INTEGER NOT NULL DEFAULT 1,
 "atualizadoPor" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL,
 CONSTRAINT "OportunidadeAcompanhamento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OportunidadeAcompanhamento_empresaId_sinal_recorte_key" ON "OportunidadeAcompanhamento"("empresaId","sinal","recorte");
CREATE INDEX "OportunidadeAcompanhamento_empresaId_recorte_idx" ON "OportunidadeAcompanhamento"("empresaId","recorte");
CREATE TABLE "OportunidadeEvento" (
 "id" TEXT NOT NULL PRIMARY KEY, "oportunidadeId" TEXT NOT NULL, "estado" TEXT NOT NULL, "observacao" TEXT NOT NULL,
 "autorId" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "OportunidadeEvento_oportunidadeId_fkey" FOREIGN KEY ("oportunidadeId") REFERENCES "OportunidadeAcompanhamento" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "OportunidadeEvento_oportunidadeId_createdAt_idx" ON "OportunidadeEvento"("oportunidadeId","createdAt");
