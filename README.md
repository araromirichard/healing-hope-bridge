# Healing & Hope Bridge

Website for **Healing & Hope Bridge**, the ongoing community welfare outreach of Church of God Mission Int'l, Living Springs (Sangotedo, Lagos): health checks, blood donation, counselling, and food and clothing for families.

The programme is permanent; each outreach (the next one is the Blood Donation Drive on 19 December 2026) is a record within it.

- Concept, PRD and FRD: [`docs/Healing-Hope-Bridge-Concept-PRD-FRD.pdf`](docs/Healing-Hope-Bridge-Concept-PRD-FRD.pdf)
- Approved static prototype: [`prototype/`](prototype/)

## Stack

Next.js (App Router, TypeScript) as a single full-stack app · PostgreSQL + Prisma · Zod validation · SCSS with BEM class names (no Tailwind) · cookie sessions for admin users.

## Run locally

```bash
cp .env.example .env        # then fill in SESSION_SECRET and the SEED_ADMIN_* values
npm install
npm run db:up               # local Postgres in Docker, port 5434
npm run db:deploy           # apply migrations
npm run db:seed             # programme areas, teams, the December outreach, first admin
npm run dev                 # http://localhost:3100
```

Admin dashboard: `/admin` (sign in with the `SEED_ADMIN_*` account).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3100 |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:seed` | Seed reference data and the first admin |

## Layout

```
prisma/            schema, migrations, seed
src/app/(site)/    public pages
src/app/admin/     dashboard (every page and action checks the session and role on the server)
src/components/    shared UI
src/lib/           data access, validation, auth, messaging
src/styles/        SCSS partials, BEM blocks
```
