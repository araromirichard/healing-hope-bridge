-- DropIndex
DROP INDEX "Participation_reference_key";

-- AlterTable
ALTER TABLE "Participation" DROP COLUMN "reference";

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "reference" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Person_reference_key" ON "Person"("reference");

