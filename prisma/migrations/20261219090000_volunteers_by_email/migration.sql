-- AlterTable: volunteers added by the team with only a name and an email have no phone.
ALTER TABLE "Person" ALTER COLUMN "phone" DROP NOT NULL;

-- Stations volunteers serve at, alongside the existing teams.
INSERT INTO "VolunteerTeam" ("id", "name", "description", "order") VALUES
  ('team_counselling', 'Counselling', 'Listen, support and pray with people who come for counselling.', 6),
  ('team_media', 'Media', 'Photos, video and posts on the day.', 7),
  ('team_protocol', 'Protocol', 'Welcome guests, guide people and keep the day running in order.', 8)
ON CONFLICT ("name") DO NOTHING;
