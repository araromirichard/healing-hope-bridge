import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// Patients registered by the team for counselling or medical treatment, and
// the thank-you-and-reminder email to blood donors.

const stamp = String(Date.now()).slice(-7);
const tomorrow = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);

test.describe("patients", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  let outreachId = "";

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: storageState("owner") });
    outreachId = await createOutreach(page, { title: `Health day ${stamp}`, slug: `health-day-${stamp}`, date: tomorrow(), status: "Published" });
    await page.close();
  });

  test("the desk registers a patient with their name in parts and an age range", async ({ page }) => {
    await page.goto(`/admin/patients?outreach=${outreachId}`);
    await page.getByLabel("First name").fill("Amaka");
    await page.getByLabel("Middle name").fill("Grace");
    await page.getByLabel("Last name").fill(`Patient${stamp}`);
    await page.getByLabel("Phone number").fill(`0806${stamp}`);
    await page.getByLabel("Email").fill(`patient-${stamp}@e2e.test`);
    await page.getByLabel("Address").fill("12 Ajose Street, Lekki");
    await page.getByLabel("Gender").selectOption("FEMALE");
    await page.getByLabel("Age range").selectOption("31-40");
    await page.getByLabel("Counselling").check();
    await page.getByLabel("Medical treatment").check();
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Register patient" }).click();
    await expect(page.getByRole("status")).toContainText(`Amaka Grace Patient${stamp} registered`);

    await page.goto(`/admin/patients?outreach=${outreachId}`);
    const row = page.locator("tr", { hasText: `Patient${stamp}` });
    await expect(row).toContainText("31 to 40");
    await expect(row).toContainText("Female");
    await expect(row).toContainText("Counselling");
    await expect(row).toContainText("Medical treatment");

    await page.goto(`/admin/people?outreach=${outreachId}&type=patient`);
    await expect(page.getByText(`Amaka Grace Patient${stamp}`)).toBeVisible();
    await page.getByRole("link", { name: `Amaka Grace Patient${stamp}` }).click();
    await expect(page.locator("tr", { hasText: "Address" })).toContainText("12 Ajose Street, Lekki");
    await page.goBack();

    // Unfiltered, the heading says what people are taking part as.
    await page.goto(`/admin/people?outreach=${outreachId}`);
    await expect(page.locator(".admin-head__sub")).toHaveText(`1 person in Health day ${stamp} · 1 patient`);

    // The dashboard counts them, by what they came for and their age range.
    await page.goto(`/admin?outreach=${outreachId}`);
    const tile = page.locator("#key-figures .admin-stats__tile", { hasText: "Registered visitors" });
    await expect(tile.locator(".admin-stats__value")).toHaveText("1");
    const card = page.locator(".admin-card", { has: page.getByRole("heading", { name: "Patients", exact: true }) });
    await expect(card.locator(".admin-bars__row", { hasText: "Counselling" }).locator(".admin-bars__count")).toHaveText("1");
    await expect(card.locator(".admin-bars__row", { hasText: "Medical treatment" }).locator(".admin-bars__count")).toHaveText("1");
    await expect(card.locator(".admin-bars__row", { hasText: "Both" }).locator(".admin-bars__count")).toHaveText("1");
    await expect(page.locator("#key-figures .admin-bars__row", { hasText: "31 to 40" })).toContainText("1");
    await expect(page.getByRole("heading", { name: "Blood donation, on the day" })).toBeVisible();
  });

  test("it says what is missing and keeps what was typed", async ({ page }) => {
    await page.goto(`/admin/patients?outreach=${outreachId}`);
    await page.getByLabel("First name").fill("Kept");
    await page.getByLabel("Last name").fill("Typed");
    await page.getByLabel("Phone number").fill("12345");
    await page.getByLabel("Gender").selectOption("MALE");
    await page.getByLabel("Age range").selectOption("20-30");
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Register patient" }).click();
    await expect(page.getByRole("status")).toContainText("Please check the highlighted fields.");
    await expect(page.getByText("Please enter a valid Nigerian phone number")).toBeVisible();
    await expect(page.getByText("Tick counselling, medical treatment or both.")).toBeVisible();
    await expect(page.getByLabel("First name")).toHaveValue("Kept");
  });

  test("blood donors are thanked and reminded once, even if the button is pressed twice", async ({ page }) => {
    await page.goto(`/admin/check-in?outreach=${outreachId}`);
    await page.getByLabel("Full name").fill(`Remi Donor${stamp}`);
    await page.getByLabel("Phone number").fill(`0807${stamp}`);
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Add and check in" }).click();
    await expect(page.getByRole("status")).toContainText("added and checked in");
    // Walk-ins are entered without an email, so this donor is listed for a call or a text.

    await page.goto(`/admin/outreaches/${outreachId}`);
    await page.getByRole("button", { name: "Remind blood donors" }).click();
    await expect(page.getByText(/Donor reminder: 0 emailed, 1 have no email/)).toBeVisible();
    await page.getByRole("button", { name: "Remind blood donors" }).click();
    await expect(page.getByText(/Donor reminder: 0 emailed, 1 skipped because they were already reminded/)).toBeVisible();
  });
});
