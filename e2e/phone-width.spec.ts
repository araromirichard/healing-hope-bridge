import { PrismaClient } from "@prisma/client";
import { TEST_DATABASE_URL, storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// On a phone, no dashboard page may be wider than the screen. A wide table
// scrolls inside its own box; the page itself never slides sideways.

const stamp = String(Date.now()).slice(-7);

test.describe("dashboard on a phone", () => {
  test.use({ storageState: storageState("owner"), viewport: { width: 360, height: 780 } });

  test("no page slides sideways", async ({ page }) => {
    // Long past, so it never becomes the default outreach other tests rely on.
    const outreachId = await createOutreach(page, { title: `Narrow ${stamp}`, slug: `narrow-${stamp}`, date: "2026-02-08", status: "Completed" });
    // Someone who took every part, which is the most a person's page has to show.
    const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const team = await db.volunteerTeam.findFirstOrThrow();
    const person = await db.person.create({
      data: {
        fullName: `Narrow Person ${stamp}`,
        reference: `NRW-${stamp}`,
        email: `a.rather.long.address.for.a.small.screen.${stamp}@e2e.test`,
        consentAt: new Date(),
        volunteer: { create: { preferredTeamId: team.id } },
        gifts: { create: { outreachId, category: "FOOD", description: "Two bags of rice and a carton of noodles" } },
        participations: { create: { outreachId, isDonor: true, donorStatus: "ATTENDED", isVolunteer: true, isPatient: true, isWalkIn: true, assignedTeamId: team.id, patientServices: ["COUNSELLING", "MEDICAL"], checkedInAt: new Date() } },
      },
    });
    await db.$disconnect();

    const paths = ["", "/check-in", "/patients", "/people", `/people/${person.id}`, "/people/import", "/volunteers", "/gifts", "/outreaches", "/outreaches/new", `/outreaches/${outreachId}`, "/impact", "/media", "/programme", "/enquiries", "/settings", "/users", "/users?add=1", "/roles", "/duplicates", "/audit", "/account"];
    for (const path of paths) {
      await page.goto(`/admin${path}${path.includes("?") ? "&" : "?"}outreach=${outreachId}`);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path || "the dashboard"} is wider than the screen`).toBeLessThanOrEqual(0);
    }
  });
});
