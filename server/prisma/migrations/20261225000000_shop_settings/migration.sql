CREATE TABLE "ShopSettings" (
  "id"          INTEGER      NOT NULL DEFAULT 1,
  "name"        TEXT         NOT NULL DEFAULT 'Centro Riparazioni',
  "address"     TEXT         NOT NULL DEFAULT '',
  "phone"       TEXT         NOT NULL DEFAULT '',
  "email"       TEXT         NOT NULL DEFAULT '',
  "vat"         TEXT         NOT NULL DEFAULT '',
  "custodyDays" INTEGER      NOT NULL DEFAULT 90,
  "logoUrl"     TEXT,
  "logoBase64"  TEXT,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopSettings_pkey" PRIMARY KEY ("id")
);
