-- CreateTable
CREATE TABLE "GalleryImageFile" (
    "imageId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "GalleryImageFile_pkey" PRIMARY KEY ("imageId")
);

-- AddForeignKey
ALTER TABLE "GalleryImageFile" ADD CONSTRAINT "GalleryImageFile_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "GalleryImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

