-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "ageRange" TEXT,
ADD COLUMN     "firstName" TEXT,
ADD COLUMN     "lastName" TEXT,
ADD COLUMN     "middleName" TEXT;

-- AlterTable
ALTER TABLE "Participation" ADD COLUMN     "isPatient" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "patientServices" TEXT[] DEFAULT ARRAY[]::TEXT[];
