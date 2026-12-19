-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "anyTime" BOOLEAN NOT NULL DEFAULT false;

-- The figure is now called "Breast examinations".
UPDATE "ImpactStat" SET "label" = 'Breast examinations' WHERE "label" = 'Breast cancer examinations';
