-- Uploaded files move from GalleryImageFile (photos only) to a general Asset
-- registry. Existing photos are carried across before the old table is dropped,
-- keeping their ids so their /media/<id>.webp addresses still work.

-- CreateEnum
CREATE TYPE "AssetKind" AS ENUM ('PHOTO', 'FLYER', 'FILE');

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "kind" "AssetKind" NOT NULL,
    "url" TEXT NOT NULL,
    "storageKey" TEXT,
    "name" TEXT,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "outreachId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetData" (
    "assetId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "AssetData_pkey" PRIMARY KEY ("assetId")
);

-- AlterTable
ALTER TABLE "GalleryImage" ADD COLUMN     "assetId" TEXT;

-- Carry existing photos across
INSERT INTO "Asset" ("id", "kind", "url", "mimeType", "size", "width", "height", "outreachId")
SELECT f."imageId", 'PHOTO', g."url", f."mimeType", octet_length(f."data"), f."width", f."height", g."outreachId"
FROM "GalleryImageFile" f
JOIN "GalleryImage" g ON g."id" = f."imageId";

INSERT INTO "AssetData" ("assetId", "data")
SELECT f."imageId", f."data"
FROM "GalleryImageFile" f
JOIN "GalleryImage" g ON g."id" = f."imageId";

UPDATE "GalleryImage" g SET "assetId" = g."id"
WHERE EXISTS (SELECT 1 FROM "Asset" a WHERE a."id" = g."id");

-- DropTable
DROP TABLE "GalleryImageFile";

-- CreateIndex
CREATE INDEX "Asset_kind_createdAt_idx" ON "Asset"("kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GalleryImage_assetId_key" ON "GalleryImage"("assetId");

-- AddForeignKey
ALTER TABLE "GalleryImage" ADD CONSTRAINT "GalleryImage_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_outreachId_fkey" FOREIGN KEY ("outreachId") REFERENCES "Outreach"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetData" ADD CONSTRAINT "AssetData_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
