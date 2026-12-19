-- CreateTable
CREATE TABLE "SendLock" (
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SendLock_pkey" PRIMARY KEY ("key")
);
