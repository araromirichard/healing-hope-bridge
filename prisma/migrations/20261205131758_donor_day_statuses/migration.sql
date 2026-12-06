-- CreateEnum
CREATE TYPE "ScreeningStatus" AS ENUM ('NOT_SCREENED', 'PASSED', 'DEFERRED');

-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('NOT_STARTED', 'DONATED', 'NOT_COMPLETED');

-- AlterTable
ALTER TABLE "Participation" ADD COLUMN     "donationStatus" "DonationStatus" NOT NULL DEFAULT 'NOT_STARTED',
ADD COLUMN     "packageCollectedAt" TIMESTAMP(3),
ADD COLUMN     "registeredAt" TIMESTAMP(3),
ADD COLUMN     "screeningStatus" "ScreeningStatus" NOT NULL DEFAULT 'NOT_SCREENED',
ADD COLUMN     "sheetEmailStatus" TEXT;
