import { serverEnv, storageState } from "./env";
import { VISITOR, expect, freshAddress, test } from "./fixtures";

// What the Google Form used to collect, now on the site: age, sex and genotype
// on the sign-up form, an email address from blood donors, a donor registration
// number for the hospital, and bringing in the form's earlier answers.

const stamp = String(Date.now()).slice(-7);

test.describe("sign-up details", () => {
  test("everyone is asked their sex, and a blood donor must give an email", async ({ page }) => {
    await page.goto("/get-involved?intent=blood");
    await page.getByLabel("Full name").fill(`Needs Email${stamp}`);
    await page.getByLabel("Phone number").fill(`0811${stamp}`);
    await page.getByRole("textbox", { name: /^Age/ }).fill("old");
    await page.getByLabel(/I agree that Healing/).check();
    await page.getByRole("button", { name: "Count me in" }).click();

    await expect(page.getByText("Please choose an option. You can pick Prefer not to say.")).toBeVisible();
    await expect(page.getByText("Please enter your email address so we can send your donor confirmation.")).toBeVisible();
    await expect(page.getByText("Please enter your age in years, numbers only.")).toBeVisible();
    // Nothing they typed is lost.
    await expect(page.getByLabel("Full name")).toHaveValue(`Needs Email${stamp}`);
  });

  test("a volunteer can still sign up without an email", async ({ page }) => {
    await page.goto("/get-involved?intent=volunteer");
    await page.getByLabel("Full name").fill(`No Email${stamp}`);
    await page.getByLabel("Phone number").fill(`0812${stamp}`);
    await page.getByLabel("Sex").selectOption({ label: "Prefer not to say" });
    await page.getByLabel(/I agree that Healing/).check();
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(page).toHaveURL(/\/thanks\/HHB-/);
    // Only blood donors get a donor registration number.
    await expect(page.locator(".thanks__reference--donor")).toHaveCount(0);
  });
});

test.describe("a blood donor's details and registration number", () => {
  test.use({ storageState: storageState("owner") });

  test("they are saved, emailed to the donor, and on the list for the hospital", async ({ page, browser }) => {
    const name = `Donor Details${stamp}`;
    const email = `details-${stamp}@e2e.test`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const theirs = await visitor.newPage();
    await theirs.goto("/get-involved?intent=blood");
    await theirs.getByLabel("Full name").fill(name);
    await theirs.getByLabel("Phone number").fill(`0813${stamp}`);
    await theirs.getByLabel("Email").fill(email);
    await theirs.getByLabel("Sex").selectOption({ label: "Male" });
    await theirs.getByRole("textbox", { name: /^Age/ }).fill("34");
    await theirs.getByLabel("Genotype").selectOption("AS");
    await theirs.getByLabel("Blood group").selectOption("B+");
    await theirs.getByLabel(/I agree that Healing/).check();
    await theirs.getByRole("button", { name: "Count me in" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
    const donorNumber = (await theirs.locator(".thanks__reference--donor .thanks__reference-code").textContent())!.trim();
    expect(donorNumber).toMatch(/^CGMI-BD-2026-\d{4}$/);
    await visitor.close();

    // The confirmation email carries the registration number.
    await page.goto(`/admin/audit?q=${email}`);
    await expect(page.locator("#messages tbody tr").first()).toContainText(`Your donor registration ID: ${donorNumber}`);

    // The person's page shows what they told us.
    await page.goto(`/admin/people?outreach=all&q=${encodeURIComponent(name)}`);
    await page.getByRole("link", { name }).click();
    const details = page.locator(".admin-table").first();
    await expect(details.locator("tr", { hasText: "Sex" })).toContainText("Male");
    await expect(details.locator("tr", { hasText: "Age" })).toContainText("34");
    await expect(details.locator("tr", { hasText: "Genotype" })).toContainText("AS");

    // The hospital's list has them, by registration number.
    await page.goto("/admin/people");
    const link = page.getByRole("link", { name: "Donor list for hospital" });
    const response = await page.request.get((await link.getAttribute("href"))!);
    expect(response.headers()["content-disposition"]).toContain("hhb-donor-list-");
    const csv = (await response.text()).replace(/^\uFEFF/, "");
    expect(csv.split("\r\n")[0]).toBe(
      "Registration Date,Donor ID,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Email Status,Attendance,Screening Status,Donation Status,Package Collection,Collection Date",
    );
    expect(csv).toMatch(new RegExp(`,${donorNumber},${name},[^,]*,${email},34,Male,B\\+,AS,[^,]*,Not arrived,Not screened,Not started,Not collected,`));
  });

  test("signing up again keeps the same registration number", async ({ browser }) => {
    const phone = `0814${stamp}`;
    const numbers: string[] = [];
    for (const round of [1, 2]) {
      const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
      const theirs = await visitor.newPage();
      await theirs.goto("/get-involved?intent=blood");
      await theirs.getByLabel("Full name").fill(`Twice Donor${stamp}`);
      await theirs.getByLabel("Phone number").fill(phone);
      await theirs.getByLabel("Email").fill(`twice-${stamp}-${round}@e2e.test`);
      await theirs.getByLabel("Sex").selectOption("FEMALE");
      await theirs.getByLabel(/I agree that Healing/).check();
      await theirs.getByRole("button", { name: "Count me in" }).click();
      await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
      numbers.push((await theirs.locator(".thanks__reference--donor .thanks__reference-code").textContent())!.trim());
      await visitor.close();
    }
    expect(numbers[0]).toBe(numbers[1]);
  });

  test("the donor list is for coordinators and owners only", async ({ browser }) => {
    const desk = await browser.newContext({ storageState: storageState("desk") });
    const response = await desk.request.get("/admin/people/donor-list?outreach=anything", { maxRedirects: 0 });
    expect([302, 303, 307, 403, 404]).toContain(response.status());
    expect(await response.text()).not.toContain("Donor registration number");
    await desk.close();
  });
});

test.describe("importing the Google Form's answers", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("coordinator") });

  const good = `Imported Good${stamp}`;
  const email = `imported-${stamp}@e2e.test`;
  const csv = [
    "Timestamp,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Consent",
    `11/20/2026 10:00:00,${good},0815${stamp},${email},41,Female,O-,AA,I consent to the use of my information for this blood donation drive.`,
    `11/20/2026 10:05:00,"Comma, Person${stamp}",0816${stamp},,,Prefer not to say,Don't know,Don't know,I consent to the use of my information for this blood donation drive.`,
    `11/20/2026 10:10:00,Bad Phone${stamp},12345,bad@e2e.test,30,Male,A+,AS,I consent to the use of my information for this blood donation drive.`,
    `11/20/2026 10:15:00,No Consent${stamp},0817${stamp},none@e2e.test,30,Male,A+,AS,`,
    `11/20/2026 10:20:00,Same Phone${stamp},0815${stamp},dup@e2e.test,22,Male,A+,AS,I consent to the use of my information for this blood donation drive.`,
  ].join("\r\n");
  const file = { name: "responses.csv", mimeType: "text/csv", buffer: Buffer.from(csv) };

  test("good rows are added as donors, and the rest are listed with the reason", async ({ page }) => {
    await page.goto("/admin/people");
    await page.getByRole("link", { name: "Import answers" }).click();
    await page.getByLabel("Responses file (.csv)").setInputFiles(file);
    await page.getByRole("button", { name: "Import answers" }).click();

    const result = page.locator(".import-result");
    await expect(result).toContainText("2 added, 0 already on record and updated, 3 skipped.");
    await expect(result.locator("tr", { hasText: `Bad Phone${stamp}` })).toContainText("valid Nigerian phone number");
    await expect(result.locator("tr", { hasText: `No Consent${stamp}` })).toContainText("Did not tick the consent box.");
    await expect(result.locator("tr", { hasText: `Same Phone${stamp}` })).toContainText("Same phone number as an earlier row in this file.");

    await page.goto(`/admin/people?outreach=all&q=${encodeURIComponent(good)}`);
    await expect(page.locator("tr", { hasText: good })).toContainText("O-");
    await page.getByRole("link", { name: good }).click();
    const details = page.locator(".admin-table").first();
    await expect(details.locator("tr", { hasText: "Sex" })).toContainText("Female");
    await expect(details.locator("tr", { hasText: "Age" })).toContainText("41");
    await expect(details.locator("tr", { hasText: "Genotype" })).toContainText("AA");
  });

  test("importing the same file again adds nobody twice", async ({ page }) => {
    await page.goto("/admin/people/import");
    await page.getByLabel("Responses file (.csv)").setInputFiles(file);
    await page.getByRole("button", { name: "Import answers" }).click();
    await expect(page.locator(".import-result")).toContainText("0 added, 2 already on record and updated, 3 skipped.");
  });

  test("a file that is not the form's answers is refused", async ({ page }) => {
    await page.goto("/admin/people/import");
    await page.getByLabel("Responses file (.csv)").setInputFiles({ name: "other.csv", mimeType: "text/csv", buffer: Buffer.from("Item,Quantity\r\nRice,4\r\n") });
    await page.getByRole("button", { name: "Import answers" }).click();
    await expect(page.getByText("That does not look like the form's responses")).toBeVisible();
  });

  test("nobody was emailed by the import, and the desk cannot use it", async ({ browser }) => {
    const owner = await browser.newContext({ storageState: storageState("owner") });
    const page = await owner.newPage();
    await page.goto(`/admin/audit?q=${email}`);
    await expect(page.locator("#messages")).toContainText("No messages yet.");
    await owner.close();

    const desk = await browser.newContext({ storageState: storageState("desk") });
    const theirs = await desk.newPage();
    await theirs.goto("/admin/people/import");
    await expect(theirs.getByRole("heading", { name: "Import answers" })).toHaveCount(0);
    await desk.close();
  });
});

test.describe("automatic import from the Google Sheet", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("coordinator") });

  const name = `Synced Donor${stamp}`;
  const id = `CGMI-BD-2026-${String((Number(stamp) % 900) + 100).padStart(4, "0")}`;
  // The Donor Registrations tab, as the sheet's script sends it.
  const csv = [
    "Registration Date,Donor ID,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Email Status,Attendance,Screening Status,Donation Status,Package Collection,Collection Date",
    `12/1/2026 09:00:00,${id},${name},818${stamp},,35,Male,B+,AA,Sent,Not arrived,Not screened,Not started,Not collected,`,
    `12/1/2026 09:05:00,,Synced Bad${stamp},12345,,35,Male,B+,AA,Sent,Not arrived,Not screened,Not started,Not collected,`,
  ].join("\r\n");
  const send = (request: import("@playwright/test").APIRequestContext, secret = serverEnv.GOOGLE_FORM_SYNC_SECRET) =>
    request.post("/api/google-form", { data: csv, headers: { Authorization: `Bearer ${secret}`, "Content-Type": "text/csv", "X-First-Row": "40" } });

  test("refuses a wrong secret, and holds answers until an outreach is chosen", async ({ page }) => {
    expect((await send(page.request, "not-the-secret")).status()).toBe(401);

    await page.goto("/admin/people/import");
    await page.getByLabel("New answers go to").selectOption("");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    expect((await send(page.request)).status()).toBe(409);
  });

  test("imports the rows sent into the chosen outreach, with the sheet's row numbers", async ({ page }) => {
    await page.goto("/admin/people/import");
    await page.getByLabel("New answers go to").selectOption({ index: 1 });
    const outreachId = await page.getByLabel("New answers go to").inputValue();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    const response = await send(page.request);
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ added: 1, updated: 0, skipped: 1 });

    await page.reload();
    const automatic = page.locator("#automatic");
    await expect(automatic).toContainText("sheet rows 40–41");
    await expect(automatic.locator("tr", { hasText: `Synced Bad${stamp}` })).toContainText("41");

    // Sent again, nobody is added twice.
    expect(await (await send(page.request)).json()).toMatchObject({ added: 0, updated: 1 });
    await page.goto(`/admin/people?outreach=all&q=${encodeURIComponent(name)}`);
    await expect(page.locator("tr", { hasText: name })).toContainText("B+");

    // The hospital's list keeps the sheet's ID, registration date and email status.
    const list = await (await page.request.get(`/admin/people/donor-list?outreach=${outreachId}`)).text();
    expect(list).toContain(`12/1/2026 09:00:00,${id},${name},`);
    expect(list).toMatch(new RegExp(`,${id},${name},[^\\r\\n]*,Sent,Not arrived,`));
  });

  const HEAD = "Registration Date,Donor ID,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Email Status,Attendance,Screening Status,Donation Status,Package Collection,Collection Date";
  const sendRows = (request: import("@playwright/test").APIRequestContext, rows: string[], firstRow = 60) =>
    request.post("/api/google-form", { data: [HEAD, ...rows].join("\r\n"), headers: { Authorization: `Bearer ${serverEnv.GOOGLE_FORM_SYNC_SECRET}`, "Content-Type": "text/csv", "X-First-Row": String(firstRow) } });
  const sheetId = (offset: number) => `CGMI-BD-2026-${String(((Number(stamp) + offset) % 900) + 100).padStart(4, "0")}`;

  test("a phone number corrected in the sheet updates the same donor, found by their ID", async ({ page }) => {
    const who = `Moved Phone${stamp}`;
    const id = sheetId(1);
    const row = (phone: string) => `12/2/2026 10:00:00,${id},${who},${phone},,30,Female,A+,AA,Sent,Not arrived,Not screened,Not started,Not collected,`;
    expect(await (await sendRows(page.request, [row(`0819${stamp}`)])).json()).toMatchObject({ added: 1, skipped: 0 });
    expect(await (await sendRows(page.request, [row(`0709${stamp}`)])).json()).toMatchObject({ added: 0, updated: 1, skipped: 0 });

    await page.goto(`/admin/people?outreach=all&q=${encodeURIComponent(who)}`);
    await expect(page.locator("tbody tr", { hasText: who })).toHaveCount(1);
    await expect(page.locator("tr", { hasText: who })).toContainText(`0709`);
  });

  test("someone who also signed up on the website is told which ID to use", async ({ page, browser }) => {
    const who = `Twice Registered${stamp}`;
    const phone = `0705${stamp}`;
    const email = `twice-reg-${stamp}@e2e.test`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const theirs = await visitor.newPage();
    await theirs.goto("/get-involved?intent=blood");
    await theirs.getByLabel("Full name").fill(who);
    await theirs.getByLabel("Phone number").fill(phone);
    await theirs.getByLabel("Email").fill(email);
    await theirs.getByLabel("Sex").selectOption({ label: "Female" });
    await theirs.getByLabel(/I agree that Healing/).check();
    await theirs.getByRole("button", { name: "Count me in" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);
    const siteId = (await theirs.locator(".thanks__reference--donor .thanks__reference-code").textContent())!.trim();
    await visitor.close();

    // The sheet's rows go to the outreach they signed up for.
    await page.goto(`/admin/check-in?q=${encodeURIComponent(who)}`);
    await expect(page.locator(".checkin__person", { hasText: who })).toHaveCount(1);
    const outreachId = await page.locator("#outreach").inputValue();
    await page.goto("/admin/people/import");
    await page.getByLabel("New answers go to").selectOption(outreachId);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    const id = sheetId(2);
    const row = `12/2/2026 11:00:00,${id},${who},${phone},${email},29,Female,O+,AA,Sent,Not arrived,Not screened,Not started,Not collected,`;
    expect(await (await sendRows(page.request, [row])).json()).toMatchObject({ updated: 1 });
    // Sent again, they are not told twice.
    await sendRows(page.request, [row]);

    const owner = await browser.newContext({ storageState: storageState("owner") });
    const log = await owner.newPage();
    await log.goto(`/admin/audit?q=${email}`);
    const told = log.locator("#messages tbody tr", { hasText: "Please use the one below" });
    await expect(told).toHaveCount(1);
    await expect(told).toContainText(id);
    await expect(told).toContainText(siteId);
    await owner.close();

    await page.goto(`/admin/check-in?q=${encodeURIComponent(who)}`);
    await expect(page.locator(".checkin__person", { hasText: who })).toContainText(`Donor no. ${id}`);
  });
});
