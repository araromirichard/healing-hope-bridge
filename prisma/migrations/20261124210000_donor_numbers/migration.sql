-- Blood donor registration numbers, shared with the hospital.
ALTER TABLE "Participation" ADD COLUMN "donorNumber" TEXT;
CREATE UNIQUE INDEX "Participation_donorNumber_key" ON "Participation"("donorNumber");

-- Existing donors get a number, in the order they signed up, per year of the outreach.
WITH numbered AS (
  SELECT p."id",
         to_char(o."startsAt" AT TIME ZONE 'Africa/Lagos', 'YYYY') AS yr,
         row_number() OVER (PARTITION BY to_char(o."startsAt" AT TIME ZONE 'Africa/Lagos', 'YYYY') ORDER BY p."createdAt", p."id") AS n
  FROM "Participation" p
  JOIN "Outreach" o ON o."id" = p."outreachId"
  WHERE p."isDonor"
)
UPDATE "Participation" p
SET "donorNumber" = 'BD-' || numbered.yr || '-' || lpad(numbered.n::text, 4, '0')
FROM numbered
WHERE numbered."id" = p."id";

-- The site records only whether a donor came. "Donated" and "Deferred" were
-- medical outcomes, which stay with the hospital; both meant the donor attended.
ALTER TABLE "Participation" ALTER COLUMN "donorStatus" DROP DEFAULT;
ALTER TYPE "DonorStatus" RENAME TO "DonorStatus_old";
CREATE TYPE "DonorStatus" AS ENUM ('PLEDGED', 'ATTENDED', 'NO_SHOW');
ALTER TABLE "Participation" ALTER COLUMN "donorStatus" TYPE "DonorStatus"
  USING (CASE WHEN "donorStatus"::text IN ('DONATED', 'DEFERRED') THEN 'ATTENDED' ELSE "donorStatus"::text END)::"DonorStatus";
ALTER TABLE "Participation" ALTER COLUMN "donorStatus" SET DEFAULT 'PLEDGED';
DROP TYPE "DonorStatus_old";
