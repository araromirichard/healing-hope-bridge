/**
 * Settings for the browser tests. They run against their own database
 * (hhb_test, on the local Docker Postgres from `npm run db:up`), which is
 * emptied and re-seeded before every run. Nothing here is a real secret.
 */
export const PORT = Number(process.env.E2E_PORT ?? 3200);
export const BASE_URL = `http://localhost:${PORT}`;

export const TEST_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://hhb:hhb_local@localhost:5434/hhb_test";

export const USERS = {
  owner: { email: "owner@e2e.test", password: "e2e-owner-password", name: "Olu Owner", role: "OWNER" },
  medical: { email: "medical@e2e.test", password: "e2e-medical-password", name: "Mope Medical", role: "MEDICAL_LEAD" },
  overseer: { email: "overseer@e2e.test", password: "e2e-overseer-password", name: "Ola Overseer", role: "OVERSEER" },
  desk: { email: "desk@e2e.test", password: "e2e-desk-password", name: "Dami Desk", role: "DESK" },
} as const;

export type Role = keyof typeof USERS;
export const storageState = (role: Role) => `e2e/.auth/${role}.json`;

/** Environment for the app server and the Prisma CLI during tests. */
export const serverEnv = {
  DATABASE_URL: TEST_DATABASE_URL,
  DATABASE_URL_UNPOOLED: TEST_DATABASE_URL,
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  SESSION_SECRET: "e2e-only-session-secret-e2e-only-session-secret",
  GOOGLE_FORM_SYNC_SECRET: "e2e-only-google-form-sync-secret",
  SEED_ADMIN_NAME: USERS.owner.name,
  SEED_ADMIN_EMAIL: USERS.owner.email,
  SEED_ADMIN_PASSWORD: USERS.owner.password,
};
