-- AlterTable
ALTER TABLE "Asset" ADD COLUMN     "caption" TEXT,
ADD COLUMN     "showOn" TEXT[] DEFAULT ARRAY[]::TEXT[];
