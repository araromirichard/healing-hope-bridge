import { storageState } from "./env";
import { expect, test } from "./fixtures";

const stamp = () => String(Date.now()).slice(-7);

test("a volunteer and gift pledge reaches the volunteers and gifts pages", async ({ page, browser }) => {
  const name = `Bola Giver${stamp()}`;
  await page.goto("/get-involved");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0805${stamp()}`);
  await page.getByLabel("Volunteer", { exact: true }).check();
  await page.getByLabel("Which team would you like to join?").selectOption({ label: "Hospitality" });
  await page.getByLabel("Give food items").check();
  await page.getByLabel("Food items: what, and roughly how much?").fill("2 bags of rice");
  await page.getByLabel("Give cash").check();
  await page.getByLabel("Amount in naira").fill("10000");
  await page.getByLabel(/I agree/).check();
  await page.getByLabel("Sex").selectOption("FEMALE");
  await page.getByRole("button", { name: "Count me in" }).click();
  await expect(page).toHaveURL(/\/thanks\//);

  const coordinator = await browser.newContext({ storageState: storageState("coordinator") });
  const admin = await coordinator.newPage();
  await admin.goto("/admin/volunteers");
  await expect(admin.getByText(name).first()).toBeVisible();
  await admin.goto("/admin/gifts");
  await expect(admin.locator("tr", { hasText: "2 bags of rice" }).first()).toContainText(name);
  await coordinator.close();
});

test("contact and partner messages reach the enquiries page", async ({ page, browser }) => {
  const contact = `Where do I park? ${stamp()}`;
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Kemi Visitor");
  await page.getByLabel("Email").fill("kemi@example.com");
  await page.getByLabel("Message").fill(contact);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toHaveText("Thank you. Your message has reached the team and someone will reply to you.");

  const partner = `We can bring 50 food packs ${stamp()}`;
  await page.goto("/partner");
  await page.getByLabel("Your name").fill("Tunde Partner");
  await page.getByLabel("Organisation").fill("Lekki Foods Ltd");
  await page.getByLabel("How would you like to support?").selectOption("Food items");
  await page.getByLabel("Phone number").fill(`0806${stamp()}`);
  await page.getByLabel("Message").fill(partner);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const coordinator = await browser.newContext({ storageState: storageState("coordinator") });
  const admin = await coordinator.newPage();
  await admin.goto("/admin/enquiries");
  await expect(admin.locator("tr", { hasText: contact })).toContainText("Contact");
  const row = admin.locator("tr", { hasText: partner });
  await expect(row).toContainText("Partner");
  await expect(row).toContainText("Lekki Foods Ltd");
  await row.getByRole("button", { name: "Mark replied" }).click();
  await expect(row.getByRole("button", { name: "Reopen" })).toBeVisible();
  await coordinator.close();
});

test("stay in touch adds a subscriber", async ({ page, browser }) => {
  const email = `sub${stamp()}@example.com`;
  await page.goto("/stay-in-touch");
  await page.getByLabel("Phone number or email").fill(email);
  await page.getByLabel(/I agree to be contacted/).check();
  await page.getByRole("button", { name: "Keep me posted" }).click();
  await expect(page.getByRole("status")).toHaveText("Thank you. We will let you know when the next outreach is announced.");

  const coordinator = await browser.newContext({ storageState: storageState("coordinator") });
  const admin = await coordinator.newPage();
  await admin.goto("/admin/enquiries");
  await expect(admin.getByText(email)).toBeVisible();
  await coordinator.close();
});

test("the hidden spam field rejects bots and saves nothing", async ({ page, browser }) => {
  const message = `Bot message ${stamp()}`;
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Spam Bot");
  await page.getByLabel("Email").fill("bot@example.com");
  await page.getByLabel("Message").fill(message);
  // People never see this field; bots fill in every input.
  await page.locator("#website").evaluate((input: HTMLInputElement) => (input.value = "https://spam.example"));
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Something went wrong and your details were not saved.")).toBeVisible();

  const coordinator = await browser.newContext({ storageState: storageState("coordinator") });
  const admin = await coordinator.newPage();
  await admin.goto("/admin/enquiries");
  await expect(admin.getByText(message)).toHaveCount(0);
  await coordinator.close();
});

test("public forms slow down repeated submissions from one address", async ({ page }) => {
  // The stay-in-touch form allows five submissions per address every ten minutes.
  for (let i = 0; i < 5; i++) {
    await page.goto("/stay-in-touch");
    await page.getByLabel("Phone number or email").fill(`limit${stamp()}${i}@example.com`);
    await page.getByLabel(/I agree to be contacted/).check();
    await page.getByRole("button", { name: "Keep me posted" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  }
  await page.goto("/stay-in-touch");
  await page.getByLabel("Phone number or email").fill(`limit${stamp()}x@example.com`);
  await page.getByLabel(/I agree to be contacted/).check();
  await page.getByRole("button", { name: "Keep me posted" }).click();
  await expect(page.getByText("Too many attempts from this connection.")).toBeVisible();
});

test("the outreach calendar file has the right time and title", async ({ request }) => {
  const response = await request.get("/outreaches/blood-donation-drive-december-2026/calendar");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/calendar");
  const ics = await response.text();
  // 08:00 in Lagos is 07:00 UTC.
  expect(ics).toContain("DTSTART:20261219T070000Z");
  expect(ics).toContain("SUMMARY:Blood Donation Drive | Healing & Hope Bridge");
  expect((await request.get("/outreaches/no-such-outreach/calendar")).status()).toBe(404);
});
