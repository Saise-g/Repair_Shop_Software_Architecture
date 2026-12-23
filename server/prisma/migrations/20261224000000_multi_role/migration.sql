ALTER TABLE "users" ADD COLUMN "roles" "UserRole"[] DEFAULT ARRAY[]::"UserRole"[];
UPDATE "users" SET "roles" = ARRAY["role"]::"UserRole"[];
ALTER TABLE "users" DROP COLUMN "role";
