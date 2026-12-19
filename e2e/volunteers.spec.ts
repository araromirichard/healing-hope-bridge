import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// Volunteers the team adds with only a name, an email and their station.

const stamp = String(Date.now()).slice(-7);

test.describe("adding a volunteer", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  let outreachId = "";

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: storageState("owner") });
    const date = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    outreachId = await createOutreach(page, { title: `Volunteer day ${stamp}`, slug: `volunteer-day-${stamp}`, date, status: "Published" });
    await page.close();
  });

  test("a name, an email and a station are enough, and they are added to the outreach", async ({ page }) => {
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    const form = page.locator("#add");
    await form.getByLabel("Name").fill(`Mide Media${stamp}`);
    await form.getByLabel("Email").fill(`mide-${stamp}@e2e.test`);
    await form.getByLabel("Station").selectOption({ label: "Media" });
    await form.getByLabel(/They agreed to their details/).check();
    await form.getByRole("button", { name: "Add volunteer" }).click();
    await expect(page.getByText(`Mide Media${stamp} added to Media for Volunteer day ${stamp}.`)).toBeVisible();

    const row = page.locator("tr", { hasText: `Mide Media${stamp}` }).first();
    await expect(row).toBeVisible();
    await expect(row).toContainText("Media");

    // Their record has no phone, and says so.
    await page.goto(`/admin/people?outreach=${outreachId}&q=${encodeURIComponent(`Mide Media${stamp}`)}`);
    await page.getByRole("link", { name: `Mide Media${stamp}` }).click();
    await expect(page.locator("tr", { hasText: "Phone" })).toContainText("Not given");
  });

  test("the same email again keeps one record", async ({ page }) => {
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    const form = page.locator("#add");
    await form.getByLabel("Name").fill(`Mide Again${stamp}`);
    await form.getByLabel("Email").fill(`MIDE-${stamp}@e2e.test`);
    await form.getByLabel("Station").selectOption({ label: "Counselling" });
    await form.getByLabel(/They agreed to their details/).check();
    await form.getByRole("button", { name: "Add volunteer" }).click();
    await expect(page.getByText(`Mide Media${stamp} (already on record) added to Counselling`)).toBeVisible();
  });

  test("volunteers can be found by name, email or station", async ({ page }) => {
    const search = async (q: string) => {
      await page.goto(`/admin/volunteers?outreach=${outreachId}`);
      await page.getByLabel("Find a volunteer").fill(q);
      await page.getByRole("button", { name: "Search" }).click();
    };
    await search(`Media${stamp}`);
    await expect(page.locator("tr", { hasText: `Mide Media${stamp}` })).toHaveCount(1);
    await search(`mide-${stamp}@`);
    await expect(page.locator("tr", { hasText: `Mide Media${stamp}` })).toHaveCount(1);
    await search("Counselling");
    await expect(page.locator("tr", { hasText: `Mide Media${stamp}` })).toHaveCount(1);
    await search(`nobody-${stamp}`);
    await expect(page.getByText("No volunteer in this outreach matches.")).toBeVisible();
    await page.getByRole("link", { name: "Clear" }).click();
    await expect(page.getByLabel("Find a volunteer")).toHaveValue("");
  });

  test("the volunteer list downloads as CSV, with the search kept", async ({ page }) => {
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    await page.getByLabel("Find a volunteer").fill(`Media${stamp}`);
    await page.getByRole("button", { name: "Search" }).click();
    const link = page.getByRole("link", { name: "Download CSV" });
    await expect(link).toHaveAttribute("href", new RegExp(`q=Media${stamp}`));
    const res = await page.request.get((await link.getAttribute("href")) ?? "");
    expect(res.headers()["content-disposition"]).toContain("hhb-volunteers-");
    const [head, ...rows] = (await res.text()).trim().split(/\r?\n/);
    expect(head).toContain(`Preferred station,In Volunteer day ${stamp},Team on the day,Checked in,Served`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(`Mide Media${stamp}`);
    expect(rows[0]).toContain(`mide-${stamp}@e2e.test`);
  });

  test("volunteers are thanked once, even if the button is pressed twice", async ({ page }) => {
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    const card = page.locator("#thanks");
    await expect(card).toContainText("Thanks all 1 volunteers");
    await card.getByRole("button", { name: "Send thank-you to volunteers" }).click();
    const notice = page.locator("#thanks .notice");
    await expect(notice).toContainText("Thank-you sent:");
    await expect(notice).not.toContainText("already thanked");

    await page.locator("#thanks").getByRole("button", { name: "Send thank-you to volunteers" }).click();
    await expect(page.locator("#thanks .notice")).toContainText("1 already thanked, skipped");

    // Recorded in the message log.
    await page.goto(`/admin/audit?q=volunteerThankYou#messages`);
    await expect(page.locator("tr", { hasText: "volunteerThankYou" }).first()).toContainText(`Thank you for serving at Volunteer day ${stamp}`);
  });

  test("the new stations are offered", async ({ page }) => {
    await page.goto("/admin/volunteers");
    const station = page.locator("#add").getByLabel("Station");
    for (const name of ["Counselling", "Media", "Protocol"]) await expect(station.locator("option", { hasText: name })).toHaveCount(1);
  });
});
