# Healing & Hope Bridge

Website and team dashboard for **Healing & Hope Bridge**, the ongoing community welfare outreach of Church of God Mission Int'l, Living Springs (Sangotedo, Lagos): health checks, blood donation, counselling, and food and clothing for families.

The programme is permanent. Each outreach is a record within it: the next one (Blood Donation Drive, 19 December 2026) is featured on the home page, and past ones stay on the site with their results.

- Concept, PRD and FRD: [`docs/Healing-Hope-Bridge-Concept-PRD-FRD.pdf`](docs/Healing-Hope-Bridge-Concept-PRD-FRD.pdf)
- Approved static prototype: [`prototype/`](prototype/)

## Stack

Next.js (App Router, TypeScript) as one full-stack app · PostgreSQL + Prisma · Zod validation · SCSS with BEM class names (no Tailwind) · signed cookie sessions for the team.

## Run locally

```bash
cp .env.example .env        # then fill in SESSION_SECRET and the SEED_ADMIN_* values
npm install
npm run db:up               # local Postgres in Docker, port 5434
npm run db:deploy           # apply migrations
npm run db:seed             # programme areas, teams, the December outreach, first Owner login
npm run dev                 # http://localhost:3100
```

The dashboard is at `/admin`. Sign in with the `SEED_ADMIN_*` account from your `.env`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3100 |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run test:coverage` | Unit tests with a coverage report (`coverage/index.html`) |
| `npm run test:e2e` | Browser tests (Playwright); see [Testing](#testing) |
| `npm run db:deploy` | Apply migrations |
| `npm run db:seed` | Seed reference data and the first Owner (safe to re-run) |

New migrations: change `prisma/schema.prisma`, then `npx prisma migrate dev --name what_changed`.

## Testing

**Unit tests** (`src/lib/**/__tests__`, Vitest) cover the logic that does not need a database: validation, CSV export, roles, phone numbers, dates, translations, safe links, rate limiting. `npm run test:coverage` reports coverage for `src/lib`.

**Browser tests** (`e2e/`, Playwright) cover the pages, forms and dashboard end to end, in desktop Chrome and, for the public pages, on a phone-sized screen (Pixel 7):

Every form on the site and in the dashboard is tested for what it saves, where that shows up, and what it refuses:

- **Public site:** every page loads with one main heading, no script errors and nothing spilling sideways on a phone; the phone menu; the language switch; the outreach calendar file
- **Public forms** (`public-forms`, `public-validation`): get-involved for each kind of help, with the follow-up questions for each choice; contact, partner and stay-in-touch; every validation message, in English and French; typed text and ticked choices kept after a mistake; the hidden spam field; rate limiting. Each is followed through to the dashboard.
- **Check-in desk:** search, check-in and undo, each donor outcome, volunteers served, walk-ins (including someone already on record) and the walk-in form's errors
- **Dashboard forms** (`backoffice-forms`): programme areas and volunteer teams (with French versions, duplicates, editing and removing); gifts brought in and pledges marked received; assigning volunteers to teams and adding standing volunteers to a later outreach; people filters; outreach pickers; the outreach and service forms (validation, French, hiding and removing services); results figures (filling from check-in, editing, removing); photos by upload and by link, captions; reminder and thank-you messages; enquiries
- **Outreaches and personal data** (`outreaches`): drafts stay off the site, photos included; publishing; removing an outreach's personal details; deleting a person
- **Owners** (`owner`): adding logins, changing roles, resetting passwords, deactivating (which ends an open session), sign-out, the one-login-per-email and keep-your-own-Owner-access rules, the sign-in attempt limit; every setting and where it shows on the site
- **Access** (`access`, `admin`): what each role can open, and direct requests to the export and upload endpoints (signed out, wrong role, another site, a file that is not a photo); the CSV columns

Each test sends a made-up client address (`e2e/fixtures.ts`), so the per-address rate limits never get in the way of reruns.

```bash
npm run db:up                         # the tests use the same local Postgres
npx playwright install chromium       # once
npm run test:e2e                      # or test:e2e:ui to watch them run
```

They use their own database, `hhb_test`, which is emptied and re-seeded at the start of each run with one login per role (see `e2e/env.ts`). The app is built and served in production mode on port 3200, so a dev server on 3100 is left alone. When a server is already running on 3200 it is reused and the database is not reset; stop it to start clean. Failures leave a trace and screenshot in `playwright-report/`.

## What is in it

**Public site**

| Page | Purpose |
| --- | --- |
| `/` | The programme first, with the next outreach featured and a live countdown. Falls back to the latest outreach when none is upcoming. |
| `/about`, `/what-we-do` | The programme and its four standing areas |
| `/outreaches`, `/outreaches/[slug]` | Upcoming and past outreaches; details, services, calendar download, and results and photos once over |
| `/give` | Blood, food items, clothes and cash (bank transfer details, shown once set) |
| `/volunteer` | Teams and how volunteering works |
| `/get-involved` | One form for blood pledges, volunteering and gifts |
| `/thanks/[reference]` | Confirmation with the person's reference and next steps |
| `/impact` | Figures added up across all outreaches |
| `/contact`, `/partner`, `/stay-in-touch`, `/privacy` | Enquiries, partner enquiries, "tell me about the next outreach", privacy notice |

**Dashboard (`/admin`)**

| Role | Can do |
| --- | --- |
| Desk | Dashboard counts, check-in, donor outcome, walk-ins |
| Coordinator | Plus people and CSV export, volunteers and teams, gifts, outreaches and services, programme areas, results and photos, enquiries, reminder and thank-you messages |
| Owner | Plus settings (contacts, socials, account details), team logins, activity log, deleting a person, anonymising an outreach |

Every dashboard page, action and export checks the session and role on the server (`requireAdmin` in `src/lib/auth.ts`).

## Photos

Coordinators add outreach photos under **Admin → Results**: choose several from a phone or computer and they upload one at a time, with a progress bar and a named reason for any that fail.

- Each photo is shrunk in the browser first (so phone photos upload quickly on mobile data), then checked on the server by its actual contents, turned upright, scaled to at most 1600px and re-encoded as WebP. Re-encoding removes camera details, including location.
- Photos of a draft outreach are served only to the signed-in team, never to visitors. Photos show on the outreach page and the home page once the outreach has ended.

## Files and storage

Every uploaded file (outreach photos, flyers, documents) is listed in one place, **Admin → Media**, and recorded in the `Asset` table.

- With `BLOB_READ_WRITE_TOKEN` set, files are kept in Vercel Blob. Without it they are kept in the database (`AssetData`), which is what local development and the tests use. Nothing else changes between the two (`src/lib/storage.ts`).
- Either way a file's address is `/media/<id>`, so links keep working if storage moves.
- Images are re-encoded as WebP; PDFs up to 4 MB are accepted as documents. An outreach's flyer can be uploaded straight from its form.
- Deleting a file in Media removes it from storage as well.

## Email

The site sends: a confirmation to anyone who signs up with an email address (in English or French, whichever they used), reminders and thank-yous from an outreach's page, alerts to the team when someone signs up or writes in, and password-reset links for team logins.

- **Connecting it.** Set `MAIL_FROM` and either `RESEND_API_KEY` (Resend) or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (any mailbox, such as one on the church's mail server). `MAIL_REPLY_TO` is optional. Until then every email is written to the activity log as "not sent" and nothing leaves the site.
- **Checking it.** Admin → Settings shows whether email is connected and has a **Send test** button. Alert recipients are set on the same page.
- **Adding an email.** Add a function to `templates` in `src/lib/mail/templates.ts` that returns a subject, heading and paragraphs, then call `sendEmail()` from `src/lib/messaging.ts`. The layout, plain-text version, escaping and log entry are handled for you.
- **Password reset.** "Forgot your password?" on the sign-in page emails a link that works once, for an hour. Only a hash of the link is stored, the answer is the same whether or not the login exists, and choosing a new password signs that person out everywhere else. Once email is connected the link is left out of the activity log; before that it is kept there (Owners only), which is how a reset can be completed while email is off.
- People who give only a phone number are recorded for a call or text; SMS and WhatsApp are not connected.

## Blood donors and the hospital

The blood donation itself is carried out by a partner hospital. The site's part is to register interest and hand over a list.

- **Sign-up.** Everyone is asked their sex; age and genotype are optional. Blood donors must give an email address and may give their blood group. What people state here is self-reported, not a medical record.
- **Donor registration number.** Each blood donor gets a number per year, in sequence (`CGMI-BD-2026-1001`, the format of the church's earlier Google Form; numbers below 1001 are the form's and are kept when its answers are imported). The confirmation email shows it in a box with a QR code, served from `/donor-qr/<id>`. It is in their confirmation email and reminder, on their thank-you page and on the check-in screen, and the desk can search by it. Signing up again keeps the same number.
- **Donor list for the hospital.** Admin → People → **Donor list for hospital** downloads every donor for the chosen outreach, with the same columns as the church's *Donor Registrations* sheet: Registration Date, Donor ID, Full Name, Phone Number, Email Address, Age, Sex, Blood Group, Genotype, Email Status, Attendance, Screening Status, Donation Status, Package Collection, Collection Date. Coordinators and Owners only; each download is logged.
- **On the day.** The check-in desk records arrival (or no-show), then for each arrived donor: screening (Passed or Deferred), donation (Donated or Not completed) and package collection, with its time. A deferred donor cannot be marked as donated; marking a donation marks screening as passed. Undoing a check-in or marking a no-show clears all three.
- **Bringing in the Google Form's answers.** Admin → People → **Import answers** takes the form's "Download responses (.csv)" file. People are matched by phone number, so importing again adds nobody twice; rows without a valid phone number or the consent tick are skipped and listed. Nobody is emailed unless the box is ticked.
- **Automatic import from the Google Sheet.** A script in the form's sheet sends new rows of its *Donor Registrations* tab (with each Donor ID, registration date and email status) to `POST /api/google-form` every 5 minutes, with the shared secret `GOOGLE_FORM_SYNC_SECRET`. They go to the outreach chosen on the Import answers page and are handled like a downloaded file; skipped rows are listed there. Setup: [`docs/google-form-sync.md`](docs/google-form-sync.md).

## Privacy policy

`/privacy` shows the church's Privacy & Data Usage Policy (`src/app/(site)/privacy/page.tsx`); change the wording only from a revised policy document. A new visitor sees a short notice on their first page with a link to the full policy. Closing it sets the `hhb_privacy` cookie for a year, and it is never shown over the policy page itself. The policy is in English; the notice is in English and French.

## Languages

The public site is in English (default) and French. Visitors switch with the globe control in the navigation (inside the menu on phone and tablet); the choice is kept in a cookie.

- Fixed text lives in `src/lib/i18n/en.ts` and `fr.ts`. They share one TypeScript type, so a missing French string fails the type check, and a test checks that placeholders match.
- Content the team manages (outreaches, services, programme areas, volunteer teams) has an optional **French version** fold on each dashboard form. Anything left empty shows in English.
- The dashboard itself is in English.
- The French was drafted alongside the English and should be read by a French speaker before launch.

## How it handles people's details

- One record per phone number; a repeat sign-up updates it rather than duplicating it.
- Consent is required and time-stamped. Contact about future outreaches is a separate, optional tick.
- The site does not record who attends a health check, breast examination or counselling, stores no clinical or counselling notes, and does not record the outcome of a blood donation.
- No card details are collected. Cash gifts go by bank transfer to the account set by an Owner.
- Owners can delete a person on request, and anonymise an outreach after the retention period.
- Exports, logins, edits and deletions are written to the activity log.

## Not connected yet

These are built up to the point where an outside service or a decision is needed:

- **Email delivery** needs a provider's details (see Email above). **SMS and WhatsApp** are not built.
- **Online card payment** and a **"request support" form** are left out until the church decides whether to offer them (FR-45 and FR-47 in the FRD).
- **Rate limiting** is in memory, which suits a single server instance. Use a shared store if the site runs on several.
- **CI.** An example workflow is in [`docs/ci.example.yml`](docs/ci.example.yml).

## Deployment

The site runs on Vercel (project `healing-hope-bridge`) with a Neon Postgres database attached through the Vercel Marketplace, both on free plans.

- Live address: https://healing-hope-bridge.vercel.app
- Deploy: `vercel deploy --prod` from this folder. The build runs `prisma migrate deploy` first, so database changes go out with the code.
- Settings on Vercel: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (set by Neon), `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL`.
- The database is in US East, next to Vercel's default region. Both can be moved to Europe later to be nearer Lagos.
- Deploys are run by hand. To deploy on every push, connect the GitHub repository in the Vercel project's Git settings.

## Before launch

1. Set contact details, social links and the church's official account details under **Admin → Settings**.
2. Have the church and its medical partners approve the service descriptions, donor eligibility guide, FAQ and privacy notice.
3. Create a login for each team member under **Admin → Team logins**. Do not share logins.
4. Deploy with a managed PostgreSQL database. Set `DATABASE_URL`, `SESSION_SECRET` (at least 32 random characters) and `NEXT_PUBLIC_SITE_URL`, run `npm run db:deploy`, then `npm run db:seed` once with the `SEED_ADMIN_*` values set.

## Layout

```
prisma/               schema, migrations, seed
src/app/(site)/       public pages
src/app/admin/        sign in and dashboard
src/components/       shared UI
src/lib/              data access, validation, auth, sign-up, messaging, CSV
src/styles/           SCSS partials (BEM); all breakpoints are in _responsive.scss
docs/                 concept/PRD/FRD and its source
prototype/            the approved static prototype
```
