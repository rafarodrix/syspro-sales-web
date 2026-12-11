CREATE TABLE "PreferenciaTabela" (
    "userId" TEXT NOT NULL,
    "tabela" TEXT NOT NULL,
    "configuracao" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    PRIMARY KEY ("userId", "tabela"),
    CONSTRAINT "PreferenciaTabela_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
