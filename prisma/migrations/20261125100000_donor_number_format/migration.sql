-- Donor registration IDs take the format the church's sign-up form already
-- gave out (CGMI-BD-2026-0027). IDs the site gives start at 1001 each year, so
-- they can never repeat one the form gave: BD-2026-0001 becomes CGMI-BD-2026-1001.
UPDATE "Participation"
SET "donorNumber" = 'CGMI-BD-' || split_part("donorNumber", '-', 2) || '-' || lpad((split_part("donorNumber", '-', 3)::int + 1000)::text, 4, '0')
WHERE "donorNumber" ~ '^BD-[0-9]{4}-[0-9]+$';
