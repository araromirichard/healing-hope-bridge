import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// Records that may be the same person, for the super admin to merge or keep apart.

const stamp = String(Date.now()).slice(-7);
const word = (n: string) => n.replace(/\d/g, (d) => "abcdefghij"[Number(d)]);
const first = `Zara${word(stamp)}`;

test.describe("possible duplicates", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  let outreachId = "";

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: storageState("owner") });
    const date = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    outreachId = await createOutreach(page, { title: `Dup day ${stamp}`, slug: `dup-day-${stamp}`, date, status: "Published" });

    // A volunteer added with only a name and email…
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    const add = page.locator("#add");
    await add.getByLabel("Name").fill(`${first} Okon`);
    await add.getByLabel("Email").fill(`zara-${stamp}@e2e.test`);
    await add.getByLabel("Station").selectOption({ label: "Media" });
    await add.getByLabel(/They agreed to their details/).check();
    await add.getByRole("button", { name: "Add volunteer" }).click();
    await expect(page.getByText("added to Media")).toBeVisible();

    // …then registered again at the desk, name the other way round, with a phone.
    await page.goto(`/admin/patients?outreach=${outreachId}`);
    await page.getByLabel("First name").fill("Okon");
    await page.getByLabel("Last name").fill(first);
    await page.getByLabel("Phone number").fill(`0802${stamp}`);
    await page.getByLabel("Email").fill(`zara-${stamp}@e2e.test`);
    await page.getByLabel("Gender").selectOption("FEMALE");
    await page.getByLabel("Age range").selectOption("25-34");
    await page.getByLabel("Medical treatment").check();
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Register patient" }).click();
    await expect(page.getByRole("status")).toContainText("registered");
    await page.close();
  });

  const pair = (page: import("@playwright/test").Page) => page.locator(".duplicate", { hasText: first });

  test("they are flagged, and can be kept apart and put back", async ({ page }) => {
    await page.goto("/admin/duplicates");
    await expect(pair(page)).toHaveCount(1);
    await expect(pair(page)).toContainText("Very likely the same");
    await expect(pair(page)).toContainText("Same email · Same name");

    await pair(page).getByRole("button", { name: "Keep separate" }).click();
    await expect(page.getByText("Kept as separate people.")).toBeVisible();
    await expect(pair(page)).toHaveCount(0);

    await page.locator("li", { hasText: first }).getByRole("button", { name: "Review again" }).click();
    await expect(pair(page)).toHaveCount(1);
  });

  test("merging keeps one record with everything from both", async ({ page }) => {
    await page.goto("/admin/duplicates");
    // The desk record has a phone and is suggested to keep.
    await expect(pair(page).getByRole("radio", { name: new RegExp(`Keep Okon ${first}`) })).toBeChecked();
    await pair(page).getByRole("button", { name: "Merge into one" }).click();
    await expect(page.getByText(`Merged into Okon ${first}`)).toBeVisible();
    await expect(pair(page)).toHaveCount(0);

    await page.goto(`/admin/people?outreach=${outreachId}&q=${first}`);
    await expect(page.locator("tbody tr")).toHaveCount(1);
    const row = page.locator("tr", { hasText: first });
    await expect(row).toContainText("Volunteer");
    await expect(row).toContainText("Patient");

    await row.getByRole("link").first().click();
    await expect(page.getByText("Prefers: Media")).toBeVisible();

    await page.goto("/admin/audit");
    await expect(page.locator("tr", { hasText: "people-merged" }).first()).toContainText("merged into");
  });
});
