import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Every public form, sent with mistakes: each field explains itself, what was
// typed is kept, and nothing is saved.

const fieldError = (page: Page, id: string) => page.locator(`.field:has(#${id}) .field__error`);

test.describe("get involved", () => {
  test("names each problem and keeps what was typed", async ({ page }) => {
    await page.goto("/get-involved");
    await page.getByLabel("Full name").fill("Ngozi Typist");
    await page.getByLabel("Phone number").fill("12345");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Sex").selectOption("FEMALE");
    await page.getByRole("button", { name: "Count me in" }).click();

    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    await expect(fieldError(page, "phone")).toHaveText("Please enter a valid Nigerian phone number, for example 0803 123 4567.");
    await expect(fieldError(page, "email")).toHaveText("Please enter a valid email address.");
    await expect(page.getByText("Please choose at least one way to take part.")).toBeVisible();
    await expect(page.getByText("Please tick the box so we can keep your details.")).toBeVisible();
    await expect(page.getByLabel("Phone number")).toHaveClass(/field__input--invalid/);
    // Nothing typed is lost.
    await expect(page.getByLabel("Full name")).toHaveValue("Ngozi Typist");
    await expect(page.getByLabel("Email")).toHaveValue("not-an-email");
    await expect(page).toHaveURL(/\/get-involved$/);
  });

  test("needs a name and a phone number", async ({ page }) => {
    await page.goto("/get-involved");
    await page.getByLabel("Give clothes").check();
    await page.getByLabel(/I agree that/).check();
    await page.getByLabel("Sex").selectOption("FEMALE");
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(fieldError(page, "fullName")).toHaveText("Please enter your full name.");
    await expect(fieldError(page, "phone")).toHaveText("Please enter your phone number.");
    // Choices made are kept too, and sent again once the mistakes are fixed.
    await expect(page.getByLabel("Give clothes")).toBeChecked();
    await expect(page.getByLabel(/I agree that/)).toBeChecked();
    await page.getByLabel("Full name").fill("Second Try");
    await page.getByLabel("Phone number").fill(`0809${String(Date.now()).slice(-7)}`);
    await page.getByLabel("Clothes: what, and roughly how much?").fill("A bag of shirts");
    await page.getByLabel("Sex").selectOption("FEMALE");
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(page).toHaveURL(/\/thanks\//);
  });

  test("checks the cash amount", async ({ page }) => {
    await page.goto("/get-involved");
    await page.getByLabel("Full name").fill("Cash Giver");
    await page.getByLabel("Phone number").fill("08031234567");
    await page.getByLabel("Give cash").check();
    await page.getByLabel("Amount in naira").fill("ten thousand");
    await page.getByLabel(/I agree that/).check();
    await page.getByLabel("Sex").selectOption("FEMALE");
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(fieldError(page, "cashAmount")).toHaveText("Please enter the amount in naira, numbers only.");
  });

  test("shows only the questions for what was chosen", async ({ page }) => {
    await page.goto("/get-involved");
    await expect(page.getByLabel("Blood group")).toHaveCount(0);
    await expect(page.getByLabel("Which team would you like to join?")).toHaveCount(0);
    await page.getByLabel("Donate blood").check();
    await expect(page.getByLabel("Blood group")).toBeVisible();
    await page.getByLabel("Donate blood").uncheck();
    await expect(page.getByLabel("Blood group")).toHaveCount(0);

    await page.getByLabel("Volunteer", { exact: true }).check();
    await expect(page.getByLabel("Your field")).toHaveCount(0);
    await page.getByLabel("I am a health professional or counsellor").check();
    await expect(page.getByLabel("Your field")).toBeVisible();
  });

  test("a clothes pledge from a health professional goes through", async ({ page }) => {
    await page.goto("/get-involved");
    await page.getByLabel("Full name").fill("Femi Clothes");
    await page.getByLabel("Phone number").fill("+234 803 765 4321");
    await page.getByLabel("Email").fill("femi@example.com");
    await page.getByLabel("Volunteer", { exact: true }).check();
    await page.getByLabel("I am a health professional or counsellor").check();
    await page.getByLabel("Your field").fill("Optometrist");
    await page.getByLabel("Anything we should know?").fill("Free on Saturdays only.");
    await page.getByLabel("Give clothes").check();
    await page.getByLabel("Clothes: what, and roughly how much?").fill("1 bag of children's clothes");
    await page.getByLabel(/I agree that/).check();
    await page.getByLabel("Let me know about future outreaches too.").check();
    await page.getByLabel("Sex").selectOption("FEMALE");
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(page).toHaveURL(/\/thanks\//);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you, Femi.");
  });

  test("explains problems in French for French readers", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "hhb_lang", value: "fr", url: baseURL! }]);
    await page.goto("/get-involved");
    await page.locator(".pledge__submit").click();
    await expect(page.locator(".field__error").first()).toBeVisible();
    await expect(page.locator(".field__error", { hasText: "Please" })).toHaveCount(0);
  });
});

test.describe("contact and partner", () => {
  test("contact needs a name, a way to reply and a message", async ({ page }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    await expect(fieldError(page, "name")).toHaveText("Please enter your name.");
    await expect(page.getByText("Please give a phone number or an email so we can reply.")).toBeVisible();
    await expect(fieldError(page, "message")).toBeVisible();
  });

  test("contact rejects a bad phone number and keeps the message", async ({ page }) => {
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("Short Phone");
    await page.getByLabel("Phone number").fill("0803");
    await page.getByLabel("Message").fill("Is there parking at the church?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(fieldError(page, "phone")).toHaveText("Please enter a valid Nigerian phone number.");
    await expect(page.getByLabel("Message")).toHaveValue("Is there parking at the church?");
  });

  test("partner asks how they would like to support", async ({ page }) => {
    await page.goto("/partner");
    await expect(page.getByLabel("Organisation")).toBeVisible();
    await expect(page.getByLabel("How would you like to support?")).toBeVisible();
    await page.getByLabel("Your name").fill("A");
    await page.getByLabel("Email").fill("partner@example");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(fieldError(page, "email")).toHaveText("Please enter a valid email address.");
  });
});

test.describe("stay in touch", () => {
  test("needs a contact and agreement", async ({ page }) => {
    await page.goto("/stay-in-touch");
    await page.getByRole("button", { name: "Keep me posted" }).click();
    await expect(page.getByText("Please enter a phone number or an email address.")).toBeVisible();
    await expect(page.getByText("Please tick the box so we can contact you.")).toBeVisible();
  });

  test("rejects something that is neither a phone number nor an email", async ({ page }) => {
    await page.goto("/stay-in-touch");
    await page.getByLabel("Phone number or email").fill("hello there");
    await page.getByLabel(/I agree to be contacted/).check();
    await page.getByRole("button", { name: "Keep me posted" }).click();
    await expect(page.getByText("Please enter a valid phone number or email address.")).toBeVisible();
    await expect(page.getByLabel("Phone number or email")).toHaveValue("hello there");
  });

  test("signing up twice is fine and says the same thing", async ({ page }) => {
    for (let i = 0; i < 2; i++) {
      await page.goto("/stay-in-touch");
      await page.getByLabel("Phone number or email").fill("0803 222 3333");
      await page.getByLabel(/I agree to be contacted/).check();
      await page.getByRole("button", { name: "Keep me posted" }).click();
      await expect(page.getByRole("status")).toHaveText("Thank you. We will let you know when the next outreach is announced.");
    }
  });
});
