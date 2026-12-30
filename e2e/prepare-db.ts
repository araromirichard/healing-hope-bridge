import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { TEST_DATABASE_URL, USERS, serverEnv } from "./env";

/**
 * Empties the test database, applies migrations, seeds it and adds one login
 * per role. Runs as part of the Playwright web server command, before the app
 * starts (Playwright starts the web server before any global setup).
 */
async function prepareDatabase() {
  // The tests delete everything in the database they are pointed at.
  const host = new URL(TEST_DATABASE_URL).hostname;
  if (!["localhost", "127.0.0.1", "db", "postgres"].includes(host)) {
    throw new Error(`Refusing to run browser tests against a non-local database (${host}).`);
  }

  const env = { ...process.env, ...serverEnv };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });

  const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
  try {
    const tables = await db.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    if (tables.length) await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} CASCADE`);

    execSync("npx prisma db seed", { env, stdio: "pipe" });

    for (const user of [USERS.medical, USERS.desk, USERS.overseer]) {
      await db.adminUser.create({
        // Extended far ahead, so the tests run outside outreach-day hours too.
        data: { email: user.email, name: user.name, role: user.role, passwordHash: await bcrypt.hash(user.password, 4), accessExtendedUntil: new Date("2099-01-01T00:00:00Z") },
      });
    }
  } finally {
    await db.$disconnect();
  }
}

prepareDatabase().catch((error) => {
  console.error(error);
  process.exit(1);
});
