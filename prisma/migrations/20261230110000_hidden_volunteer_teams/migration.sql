-- Teams the organisers assign people to, but that visitors cannot choose when signing up.
ALTER TABLE "VolunteerTeam" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT true;

INSERT INTO "VolunteerTeam" ("id", "name", "description", "order", "isPublic") VALUES
  ('team_admin', 'Admin', 'Organise the outreach and keep its records.', 9, false)
ON CONFLICT ("name") DO NOTHING;
