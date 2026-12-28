-- QR recensioni configurabili nelle impostazioni + disattivazione per singolo cliente
ALTER TABLE "ShopSettings" ADD COLUMN "reviewLinks" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "customers" ADD COLUMN "reviewQrDisabled" BOOLEAN NOT NULL DEFAULT false;
