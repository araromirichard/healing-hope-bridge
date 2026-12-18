-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "accessExtendedUntil" TIMESTAMP(3),
ADD COLUMN     "tempPasswordExpiresAt" TIMESTAMP(3);
