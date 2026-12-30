-- The team's targets for the December 2026 outreach, set before the dashboard had a place for them.
UPDATE "Outreach" SET "targetVisitors" = COALESCE("targetVisitors", 300), "targetDonors" = COALESCE("targetDonors", 20) WHERE "slug" = 'blood-donation-drive-december-2026';
