import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, PORT, serverEnv } from "./e2e/env";

/**
 * Browser tests. Run with `npm run test:e2e` (needs `npm run db:up` first).
 * They build the app and run it in production mode on port 3200 against the
 * hhb_test database, so they never touch the development data on 3100.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // The app rate-limits sign-ins and public forms per address; keep the load modest.
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    // Phone layout: the public pages people mostly reach from WhatsApp links.
    { name: "phone", use: { ...devices["Pixel 7"] }, dependencies: ["setup"], grep: /@phone/ },
  ],
  webServer: {
    command: `npx tsx e2e/prepare-db.ts && npm run build && npx next start -p ${PORT}`,
    url: `${BASE_URL}/`,
    env: serverEnv,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
  },
});
