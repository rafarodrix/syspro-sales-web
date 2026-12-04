CREATE TABLE "SystemSettings" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "appearancePalette" TEXT NOT NULL DEFAULT 'blue'
);
INSERT INTO "SystemSettings" ("id", "appearancePalette") VALUES ('global', 'blue');
ALTER TABLE "User" DROP COLUMN "appearancePalette";
