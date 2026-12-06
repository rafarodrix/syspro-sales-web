ALTER TABLE "OportunidadeAcompanhamento" ADD COLUMN "responsavelId" TEXT;
ALTER TABLE "OportunidadeAcompanhamento" ADD COLUMN "prazo" TEXT;
ALTER TABLE "OportunidadeAcompanhamento" ADD COLUMN "resolvidaEm" DATETIME;
ALTER TABLE "OportunidadeEvento" ADD COLUMN "autorNome" TEXT;
ALTER TABLE "OportunidadeEvento" ADD COLUMN "estadoAnterior" TEXT;
ALTER TABLE "OportunidadeEvento" ADD COLUMN "responsavelId" TEXT;
ALTER TABLE "OportunidadeEvento" ADD COLUMN "prazo" TEXT;
