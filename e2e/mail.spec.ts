import type { Page } from "@playwright/test";
import { storageState } from "./env";
import { expect, freshAddress, test, VISITOR } from "./fixtures";

// Email: what is sent to people who sign up, and resetting a forgotten password.
// No mail provider is connected in tests, so every email is recorded in the
// activity log instead, which is where these tests read it back.

const stamp = String(Date.now()).slice(-7);

/** The row for the latest message to `address` in the Owner's activity log. */
async function latestMessage(page: Page, address: string) {
  await page.goto(`/admin/audit?q=${encodeURIComponent(address)}`);
  return page.locator("#messages tbody tr").first();
}

test.describe("confirmation email", () => {
  test.use({ storageState: storageState("owner") });

  test("someone who gives an email is sent their reference and what they chose", async ({ page, browser }) => {
    const email = `donor-${stamp}@e2e.test`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const theirs = await visitor.newPage();
    await theirs.goto("/get-involved?intent=blood&intent=food");
    await theirs.getByLabel("Full name").fill(`Emailia Donor${stamp}`);
    await theirs.getByLabel("Phone number").fill(`0805${stamp}`);
    await theirs.getByLabel("Email").fill(email);
    await theirs.getByLabel(/I agree that Healing/).check();
    await theirs.getByLabel("Sex").selectOption("FEMALE");
    await theirs.getByRole("button", { name: "Count me in" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
    const reference = theirs.url().split("/").pop()!;
    await visitor.close();

    const row = await latestMessage(page, email);
    await expect(row).toContainText("signupConfirmation");
    // A blood donor gets the registration email: their ID first, then everything they chose.
    await expect(row).toContainText(/Blood Donation Registration - CGMI-BD-\d{4}-\d{4}/);
    await expect(row).toContainText(`Dear Emailia Donor${stamp},`);
    await expect(row).toContainText("Present your ID and full name at the verification desk.");
    await expect(row).toContainText("Donate blood");
    await expect(row).toContainText("Give food items");
    await expect(row).toContainText(`/thanks/${reference}`);
  });

  test("it is written in French for someone using the site in French", async ({ page, browser }) => {
    const email = `donneur-${stamp}@e2e.test`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    await visitor.addCookies([{ name: "hhb_lang", value: "fr", domain: "localhost", path: "/" }]);
    const theirs = await visitor.newPage();
    await theirs.goto("/get-involved?intent=volunteer");
    await theirs.getByLabel("Nom complet").fill(`Francine Benevole${stamp}`);
    await theirs.getByLabel("Numéro de téléphone").fill(`0804${stamp}`);
    await theirs.getByLabel("E-mail").fill(email);
    await theirs.getByLabel(/J’accepte que Healing/).check();
    await theirs.getByLabel("Sexe").selectOption("FEMALE");
    await theirs.getByRole("button", { name: "Je participe" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
    await visitor.close();

    const row = await latestMessage(page, email);
    await expect(row).toContainText("Votre inscription à Healing & Hope Bridge");
    await expect(row).toContainText("Merci, Francine.");
    await expect(row).toContainText("Être bénévole");
  });

  test("someone with only a phone number is recorded for a call or a text", async ({ page, browser }) => {
    const phone = `0803${stamp}`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const theirs = await visitor.newPage();
    await theirs.goto("/get-involved?intent=clothes");
    await theirs.getByLabel("Full name").fill(`Phoney Only${stamp}`);
    await theirs.getByLabel("Phone number").fill(phone);
    await theirs.getByLabel(/I agree that Healing/).check();
    await theirs.getByLabel("Sex").selectOption("FEMALE");
    await theirs.getByRole("button", { name: "Count me in" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
    await visitor.close();

    const row = await latestMessage(page, `+234${phone.slice(1)}`);
    await expect(row).toContainText("not sent");
    await expect(row).toContainText("Thank you, Phoney.");
  });
});

test.describe("resetting a forgotten password", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });

  const email = `forgetful-${stamp}@e2e.test`;
  const oldPassword = "the-old-long-password";
  const newPassword = "a-brand-new-long-password";
  let resetLink = "";

  const cleanBrowser = (browser: import("@playwright/test").Browser) => browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });

  async function signIn(page: Page, password: string) {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  test("asking for a link says the same thing whether or not the login exists", async ({ page, browser }) => {
    await page.goto("/admin/users");
    const add = page.locator(".admin-card", { hasText: "Add a login" });
    await add.getByLabel("Name").fill(`Forgetful Desk ${stamp}`);
    await add.getByLabel("Email").fill(email);
    await add.getByLabel("Role").selectOption({ label: "Desk" });
    await add.getByLabel("Password").fill(oldPassword);
    await add.getByRole("button", { name: "Create login" }).click();
    await expect(page.getByText(`Login created for Forgetful Desk ${stamp}.`)).toBeVisible();

    const context = await cleanBrowser(browser);
    const theirs = await context.newPage();
    const answer = "If that email has a team login, a link to choose a new password is on its way.";

    await theirs.goto("/admin/login");
    await theirs.getByRole("link", { name: "Forgot your password?" }).click();
    // The sign-in page has an Email box too: wait for the new page before typing.
    await expect(theirs.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await theirs.getByLabel("Email").fill("someone@nowhere"); // the browser accepts this; the server does not
    await theirs.getByRole("button", { name: "Send me a link" }).click();
    await expect(theirs.getByText("Enter the email address you sign in with.")).toBeVisible();

    await theirs.getByLabel("Email").fill(`nobody-${stamp}@e2e.test`);
    await theirs.getByRole("button", { name: "Send me a link" }).click();
    await expect(theirs.getByRole("status")).toContainText(answer);

    await theirs.goto("/admin/forgot");
    await theirs.getByLabel("Email").fill(email.toUpperCase());
    await theirs.getByRole("button", { name: "Send me a link" }).click();
    await expect(theirs.getByRole("status")).toContainText(answer);
    await context.close();

    // Nothing was sent to the address with no login.
    await page.goto(`/admin/audit?q=nobody-${stamp}@e2e.test`);
    await expect(page.locator("#messages")).toContainText("No messages yet.");

    const row = await latestMessage(page, email);
    await expect(row).toContainText("Reset your Healing & Hope Bridge password");
    resetLink = (await row.innerText()).match(/https?:\/\/\S+\/admin\/reset\/[A-Za-z0-9_-]+/)![0];
  });

  test("the link sets a new password, signs them out elsewhere, and works only once", async ({ browser }) => {
    // A session opened with the old password, before the reset.
    const before = await cleanBrowser(browser);
    const old = await before.newPage();
    await signIn(old, oldPassword);
    await expect(old).toHaveURL(/\/admin$/, { timeout: 20_000 });

    const context = await cleanBrowser(browser);
    const page = await context.newPage();
    await page.goto(new URL(resetLink).pathname);
    await expect(page.getByText(`For ${email}.`)).toBeVisible();

    await page.getByLabel("New password", { exact: false }).first().fill("short");
    await page.getByLabel("New password again").fill("short");
    await page.getByRole("button", { name: "Save new password" }).click();
    // The browser stops a short password before it is sent (the server checks again).
    expect(await page.getByLabel("New password again").evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
    await expect(page).toHaveURL(/\/admin\/reset\//);

    await page.getByLabel("New password", { exact: false }).first().fill(newPassword);
    await page.getByLabel("New password again").fill(`${newPassword}-typo`);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("The two passwords do not match.")).toBeVisible();

    await page.getByLabel("New password", { exact: false }).first().fill(newPassword);
    await page.getByLabel("New password again").fill(newPassword);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page).toHaveURL(/\/admin\/login\?reset=1$/);
    await expect(page.getByText("Your password has been changed. Sign in with the new one.")).toBeVisible();

    // The old password no longer works; the new one does.
    await signIn(page, oldPassword);
    await expect(page.getByText("That email and password do not match.")).toBeVisible();
    await signIn(page, newPassword);
    await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });

    // The session from before the reset has been ended.
    await old.goto("/admin");
    await expect(old).toHaveURL(/\/admin\/login$/);
    await before.close();

    // The link cannot be used a second time.
    await page.goto(new URL(resetLink).pathname);
    await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
    await context.close();
  });

  test("a made-up link does not work", async ({ browser }) => {
    const context = await cleanBrowser(browser);
    const page = await context.newPage();
    await page.goto("/admin/reset/this-is-not-a-real-reset-token-000000");
    await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
    await context.close();
  });
});
