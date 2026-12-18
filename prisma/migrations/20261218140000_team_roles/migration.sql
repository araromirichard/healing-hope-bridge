-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "teamRoleId" TEXT;

-- CreateTable
CREATE TABLE "TeamRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "access" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamRole_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeamRole_name_key" ON "TeamRole"("name");

-- AddForeignKey
ALTER TABLE "AdminUser" ADD CONSTRAINT "AdminUser_teamRoleId_fkey" FOREIGN KEY ("teamRoleId") REFERENCES "TeamRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Starting team roles. The super admin can rename them, change what they open, or remove them.
INSERT INTO "TeamRole" ("id", "name", "access") VALUES
  ('role_admin', 'Admin', ARRAY['patients']),
  ('role_counsellor', 'Counsellor', ARRAY['patients']),
  ('role_protocol', 'Protocol', ARRAY['patients']),
  ('role_welfare', 'Welfare', ARRAY['patients', 'gifts']),
  ('role_media', 'Media', ARRAY['media', 'results']);

-- Existing desk and coordinator logins become Admins.
UPDATE "AdminUser" SET "role" = 'DESK', "teamRoleId" = 'role_admin' WHERE "role" IN ('DESK', 'COORDINATOR');
