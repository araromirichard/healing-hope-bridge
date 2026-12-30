import type { Locator, Page } from "@playwright/test";
import { storageState } from "./env";
import { expect, freshAddress, test, VISITOR } from "./fixtures";
import { createOutreach } from "./helpers";

// Every dashboard form: what it saves, where that shows, and what it refuses.

const stamp = () => String(Date.now()).slice(-7);
const phone = () => `080${String(Date.now()).slice(-8)}`;

/** The form whose text input `name` currently holds `value`. */
const formWith = (page: Page, value: string, name = "name") => page.locator("form", { has: page.locator(`input[name="${name}"][value="${value}"]`) });

/** Reloads `path` until `check` passes: for saves that do not move to a new page. */
async function eventually(page: Page, path: string, check: () => Promise<void>) {
  await expect(async () => {
    await page.goto(path);
    await check();
  }).toPass({ timeout: 10_000 });
}

const openFrench = async (scope: Locator) => scope.locator("summary", { hasText: "French version" }).click();

async function addWalkIn(page: Page, outreachId: string | null, person: { name: string; phone: string; donor?: boolean; volunteer?: boolean; future?: boolean }) {
  await page.goto(outreachId ? `/admin/check-in?outreach=${outreachId}` : "/admin/check-in");
  await page.getByLabel("Full name").fill(person.name);
  await page.getByLabel("Phone number").fill(person.phone);
  if (person.donor === false) await page.getByLabel("Giving blood", { exact: true }).uncheck();
  if (person.volunteer) await page.getByLabel("Volunteering").check();
  await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
  if (person.future) await page.getByLabel("They would like to hear about future outreaches.").check();
  await page.getByRole("button", { name: "Add and check in" }).click();
  await expect(page.getByRole("status")).toContainText("added and checked in");
}

test.describe("programme areas and volunteer teams", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  const area = `Dental care ${stamp()}`;
  const team = `First aid ${stamp()}`;

  test("an area is added in English and French and shows on What we do", async ({ page, context, baseURL }) => {
    await page.goto("/admin/programme");
    const form = page.locator("form", { has: page.locator("#area-name-new") });
    await form.locator("#area-name-new").fill(area);
    await form.locator("#area-icon-new").selectOption("health");
    await form.locator("#area-description-new").fill("Check-ups and advice on looking after teeth.");
    await openFrench(form);
    await form.locator("#area-new-fr-name").fill(`Soins dentaires ${area.slice(-7)}`);
    await form.getByRole("button", { name: "Add area" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto("/what-we-do");
    await expect(page.getByText(area)).toBeVisible();
    await context.addCookies([{ name: "hhb_lang", value: "fr", url: baseURL! }]);
    await page.goto("/what-we-do");
    await expect(page.getByText(`Soins dentaires ${area.slice(-7)}`)).toBeVisible();
    // No French description was given, so the English one shows.
    await expect(page.getByText("Check-ups and advice on looking after teeth.")).toBeVisible();
  });

  test("area names must be unique and filled in", async ({ page }) => {
    await page.goto("/admin/programme");
    const form = page.locator("form", { has: page.locator("#area-name-new") });
    await form.locator("#area-name-new").fill(area);
    await form.locator("#area-description-new").fill("Again.");
    await form.getByRole("button", { name: "Add area" }).click();
    await expect(page.getByText("There is already an area with that name.")).toBeVisible();

    // Spaces get past the browser's check but not the server's.
    await page.goto("/admin/programme");
    await page.locator("#area-name-new").fill("   ");
    await page.locator("#area-description-new").fill("   ");
    await page.getByRole("button", { name: "Add area" }).click();
    await expect(page.getByText("An area needs a name and a description.")).toBeVisible();
  });

  test("an area is edited and removed", async ({ page }) => {
    await page.goto("/admin/programme");
    const form = formWith(page, area);
    await form.locator('input[name="description"]').fill("Updated: free dental check-ups.");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.goto("/what-we-do");
    await expect(page.getByText("Updated: free dental check-ups.")).toBeVisible();

    await page.goto("/admin/programme");
    await formWith(page, area).getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect(formWith(page, area)).toHaveCount(0);
    await page.goto("/what-we-do");
    await expect(page.getByText(area)).toHaveCount(0);
  });

  test("a team is added, offered on the sign-up form, renamed and removed", async ({ page }) => {
    await page.goto("/admin/programme");
    await page.locator("#team-name-new").fill(team);
    await page.locator("#team-description-new").fill("Look after anyone who feels faint.");
    await page.getByRole("button", { name: "Add team" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto("/volunteer");
    await expect(page.getByText(team)).toBeVisible();
    await page.goto("/get-involved");
    await page.getByLabel("Volunteer", { exact: true }).check();
    await expect(page.getByLabel("Which team would you like to join?").locator("option", { hasText: team })).toHaveCount(1);

    await page.goto("/admin/programme");
    await page.locator("#team-name-new").fill("Hospitality");
    await page.locator("#team-description-new").fill("Duplicate.");
    await page.getByRole("button", { name: "Add team" }).click();
    await expect(page.getByText("There is already a team with that name.")).toBeVisible();

    const renamed = `${team} and care`;
    await page.goto("/admin/programme");
    // Matched by the saved name: typing changes the field, not the page's markup.
    const teamForm = formWith(page, team);
    await teamForm.locator('input[name="name"]').fill(renamed);
    await teamForm.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect(formWith(page, renamed)).toHaveCount(1);

    // Kept off the site, but still there to assign volunteers to.
    await formWith(page, renamed).getByLabel("Visitors can choose this team when they sign up").uncheck();
    await formWith(page, renamed).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await eventually(page, "/get-involved", async () => {
      await page.getByLabel("Volunteer", { exact: true }).check();
      await expect(page.getByLabel("Which team would you like to join?").locator("option", { hasText: renamed })).toHaveCount(0, { timeout: 1000 });
    });
    await page.goto("/admin/volunteers");
    await expect(page.locator("#add").getByLabel("Station").locator("option", { hasText: renamed })).toHaveCount(1);
    await page.goto("/admin/programme");

    await formWith(page, renamed).getByRole("button", { name: "Remove" }).click();
    await expect(formWith(page, renamed)).toHaveCount(0);
    await page.goto("/volunteer");
    await expect(page.getByText(renamed)).toHaveCount(0);
  });
});

test.describe("gifts", () => {
  test.use({ storageState: storageState("owner") });

  test("a gift brought in is recorded as received", async ({ page }) => {
    const what = `Rice from Mrs Ade ${stamp()}`;
    await page.goto("/admin/gifts");
    await page.getByLabel("Kind").selectOption({ label: "Food" });
    await page.getByLabel(/Quantity/).fill("3 bags");
    await page.getByLabel("What was given, and by whom if known").fill(what);
    await page.getByRole("button", { name: "Save gift" }).click();
    const row = page.locator("tr", { hasText: what });
    await expect(row).toContainText("3 bags");
    await expect(row).toContainText("Received");
    await expect(row).toContainText("Recorded at the desk");
  });

  test("an empty gift or a bad amount is refused", async ({ page }) => {
    await page.goto("/admin/gifts");
    await page.getByRole("button", { name: "Save gift" }).click();
    await expect(page.getByText("Describe the gift, or enter an amount.")).toBeVisible();

    await page.getByLabel("Kind").selectOption({ label: "Cash" });
    await page.getByLabel(/Amount in naira/).fill("five thousand");
    await page.getByRole("button", { name: "Save gift" }).click();
    await expect(page.getByText("Enter the amount in naira, numbers only.")).toBeVisible();
  });

  test("a pledged gift is marked received, and back", async ({ page, browser }) => {
    const what = `Noodles ${stamp()}`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const form = await visitor.newPage();
    await form.goto("/get-involved");
    await form.getByLabel("Full name").fill("Pledge Giver");
    await form.getByLabel("Phone number").fill(phone());
    await form.getByLabel("Give food items").check();
    await form.getByLabel("Food items: what, and roughly how much?").fill(what);
    await form.getByLabel(/I agree that/).check();
    await form.getByLabel("Sex").selectOption("FEMALE");
    await form.getByRole("button", { name: "Count me in" }).click();
    await expect(form).toHaveURL(/\/thanks\//);
    await visitor.close();

    await page.goto("/admin/gifts");
    const row = page.locator("tr", { hasText: what });
    await expect(row).toContainText("Pledged");
    await row.getByRole("button", { name: "Mark received" }).click();
    await expect(row).toContainText("Received");
    await row.getByRole("button", { name: "Undo" }).click();
    await expect(row).toContainText("Pledged");
  });
});

test.describe("volunteers", () => {
  test.use({ storageState: storageState("owner") });

  test("a volunteer is given a team, and a standing volunteer is added to a later outreach", async ({ page }) => {
    const keen = `Keen Volunteer${stamp()}`;
    const once = `Oneoff Volunteer${stamp()}`;
    await addWalkIn(page, null, { name: keen, phone: phone(), donor: false, volunteer: true, future: true });
    await addWalkIn(page, null, { name: once, phone: phone(), donor: false, volunteer: true });

    await page.goto("/admin/volunteers");
    const select = page.getByLabel(`Team for ${keen}`);
    await select.selectOption({ label: "Welfare" });
    await page.locator("form", { has: select }).getByRole("button", { name: "Save" }).click();
    // Saving does not reload the page, so check from a fresh load until it shows.
    await expect(async () => {
      await page.reload();
      await expect(page.getByLabel(`Team for ${keen}`).locator("option:checked")).toHaveText("Welfare", { timeout: 1000 });
    }).toPass({ timeout: 10_000 });

    const later = `E2E Later Outreach ${stamp()}`;
    const id = await createOutreach(page, { title: later, slug: `e2e-later-${stamp()}`, date: "2027-05-08", status: "Published" });
    await page.goto(`/admin/volunteers?outreach=${id}`);
    // Only people who asked to hear about future outreaches can be added.
    await expect(page.locator("tr", { hasText: once }).getByRole("button", { name: "Add to this outreach" })).toHaveCount(0);
    await page.locator("tr", { hasText: keen }).getByRole("button", { name: "Add to this outreach" }).click();
    await expect(page.getByLabel(`Team for ${keen}`)).toBeVisible();
  });
});

test.describe("check-in desk", () => {
  test.use({ storageState: storageState("medical") });

  test("check-in and each donor outcome can be undone", async ({ page }) => {
    const name = `Undo Donor${stamp()}`;
    await addWalkIn(page, null, { name, phone: phone() });
    await page.getByLabel("Find someone").fill(name);
    await page.getByRole("button", { name: "Search" }).click();
    const row = page.locator(".checkin__person", { hasText: name });
    await expect(row).toHaveCount(1);

    await row.getByRole("button", { name: "Checked in as donor ✓ (undo)" }).click();
    await expect(row.getByRole("button", { name: "Check in as donor", exact: true })).toBeVisible();
    await row.getByRole("button", { name: "Check in as donor", exact: true }).click();
    await expect(row).toContainText("Arrived");

    await row.getByRole("button", { name: "No-show", exact: true }).click();
    await expect(row.getByRole("button", { name: "No-show ✓" })).toBeVisible();
    await row.getByRole("button", { name: "No-show ✓" }).click();
    await expect(row.getByRole("button", { name: "No-show", exact: true })).toBeVisible();
  });

  test("arrived and no-show never contradict each other", async ({ page }) => {
    const name = `Either Donor${stamp()}`;
    await addWalkIn(page, null, { name, phone: phone() });
    await page.goto(`/admin/check-in?q=${encodeURIComponent(name)}`);
    const row = page.locator(".checkin__person", { hasText: name });
    await expect(row).toContainText("Donor · Attended");

    // Marking someone who was checked in as a no-show takes the check-in away.
    await row.getByRole("button", { name: "No-show", exact: true }).click();
    await expect(row).toContainText("Donor · No-show");
    await expect(row.getByRole("button", { name: "Check in as donor", exact: true })).toBeVisible();
    await expect(row).not.toContainText("Arrived");

    // Taking the no-show back leaves them expected, not arrived.
    await row.getByRole("button", { name: "No-show ✓" }).click();
    await expect(row).toContainText("Donor · Pledged");
    await expect(row.getByRole("button", { name: "Check in as donor", exact: true })).toBeVisible();
    await expect(row).not.toContainText("Arrived");

    // Checking in someone marked as a no-show clears the no-show.
    await row.getByRole("button", { name: "No-show", exact: true }).click();
    await expect(row).toContainText("Donor · No-show");
    await row.getByRole("button", { name: "Check in as donor", exact: true }).click();
    await expect(row).toContainText("Donor · Attended");
    await expect(row).toContainText("Arrived");
    await expect(row.getByRole("button", { name: "No-show", exact: true })).toBeVisible();
  });

  test("checking in as a volunteer does not check someone in as a donor", async ({ page, browser }) => {
    const owner = await browser.newPage({ storageState: storageState("owner") });
    const outreachId = await createOutreach(owner, { title: `Roles ${stamp()}`, slug: `roles-${stamp()}`, date: "2026-03-14", status: "Completed" });
    await owner.close();
    const name = `Both Roles${stamp()}`;
    await addWalkIn(page, outreachId, { name, phone: phone(), volunteer: true });
    await page.goto(`/admin/check-in?outreach=${outreachId}`);
    const row = page.locator(".checkin__person", { hasText: name });
    const did = (label: string) => page.locator(".admin-bars__row", { has: page.getByText(label, { exact: true }) });
    await row.getByRole("button", { name: "Checked in as donor ✓ (undo)" }).click();
    await row.getByRole("button", { name: "Check in as volunteer" }).click();
    await expect(row.getByRole("button", { name: "Check in as donor", exact: true })).toBeVisible();
    await expect(row).toContainText("Donor · Pledged");
    await expect(did("Volunteer only")).toContainText("1");

    await row.getByRole("button", { name: "Check in as donor", exact: true }).click();
    await expect(did("Donor + volunteer")).toContainText("1");

    // Undoing one role leaves the other.
    await row.getByRole("button", { name: "Checked in as donor ✓ (undo)" }).click();
    await expect(row.getByRole("button", { name: "Checked in as volunteer ✓ (undo)" })).toBeVisible();
    await expect(did("Volunteer only")).toContainText("1");
    await expect(row).toContainText("Arrived");
  });

  test("a no-show donor who volunteered counts as having come, without a check-in", async ({ page, browser }) => {
    const owner = await browser.newPage({ storageState: storageState("owner") });
    // Long past, so it never becomes the default outreach other tests rely on.
    const outreachId = await createOutreach(owner, { title: `Counts ${stamp()}`, slug: `counts-${stamp()}`, date: "2026-03-07", status: "Completed" });
    await owner.close();
    const name = `Served Donor${stamp()}`;
    await addWalkIn(page, outreachId, { name, phone: phone(), volunteer: true });
    await page.goto(`/admin/check-in?outreach=${outreachId}`);
    const row = page.locator(".checkin__person", { hasText: name });
    const tile = (label: string) => page.locator(".admin-stats__tile", { has: page.getByText(label, { exact: true }) });

    await row.getByRole("button", { name: "No-show", exact: true }).click();
    await expect(tile("Did not come").locator(".admin-stats__value")).toHaveText("1");
    await expect(tile("Came").locator(".admin-stats__value")).toHaveText("0");

    await row.getByRole("button", { name: "Check in as volunteer" }).click();
    await expect(row.getByRole("button", { name: "Checked in as volunteer ✓ (undo)" })).toBeVisible();
    await expect(row).toContainText("Donor · No-show");
    await expect(row).not.toContainText("Arrived");
    await expect(tile("Came").locator(".admin-stats__value")).toHaveText("1");
    await expect(tile("Did not come").locator(".admin-stats__value")).toHaveText("0");
    await expect(tile("Blood donors")).toContainText("0 arrived to donate · 1 no-show · 0 not recorded");
    await page.screenshot({ path: test.info().outputPath("check-in.png"), fullPage: true });
  });

  test("an arrived donor's screening, donation and package are recorded", async ({ page }) => {
    const name = `Day Donor${stamp()}`;
    await addWalkIn(page, null, { name, phone: phone() });
    await page.goto(`/admin/check-in?q=${encodeURIComponent(name)}`);
    const row = page.locator(".checkin__person", { hasText: name });
    await expect(row).toContainText("Screening: Not screened · Donation: Not started · Package: Not collected");

    // Deferred at screening, so not donated.
    await row.getByRole("button", { name: "Deferred", exact: true }).click();
    await expect(row).toContainText("Screening: Deferred · Donation: Not started");

    // Recording a donation means they passed screening after all.
    await row.getByRole("button", { name: "Donated", exact: true }).click();
    await expect(row).toContainText("Screening: Passed · Donation: Donated");
    await row.getByRole("button", { name: "Package collected", exact: true }).click();
    await expect(row).toContainText("Package: Collected");
    await expect(row.getByRole("button", { name: "Package collected ✓" })).toBeVisible();

    // Deferring afterwards takes the donation away.
    await row.getByRole("button", { name: "Deferred", exact: true }).click();
    await expect(row).toContainText("Screening: Deferred · Donation: Not started");

    // Marking a no-show clears the day; the buttons are only for donors who arrived.
    await row.getByRole("button", { name: "No-show", exact: true }).click();
    await expect(row).not.toContainText("Screening:");
    await expect(row.getByRole("button", { name: "Donated", exact: true })).toHaveCount(0);
    await row.getByRole("button", { name: "Check in as donor", exact: true }).click();
    await expect(row).toContainText("Screening: Not screened · Donation: Not started · Package: Not collected");
  });

  test("the super admin finds donors by how their day ended", async ({ page, browser }) => {
    const tag = stamp();
    const deferred = `Deferred Donor${tag}`;
    const donated = `Given Donor${tag}`;
    for (const [name, button] of [
      [deferred, "Deferred"],
      [donated, "Donated"],
    ] as const) {
      await addWalkIn(page, null, { name, phone: phone() });
      await page.goto(`/admin/check-in?q=${encodeURIComponent(name)}`);
      const row = page.locator(".checkin__person", { hasText: name });
      await row.getByRole("button", { name: button, exact: true }).click();
      await expect(row.getByRole("button", { name: `${button} ✓` })).toBeVisible();
    }

    const owner = await browser.newPage({ storageState: storageState("owner") });
    const filter = async (outcome: string) => {
      await owner.goto(`/admin/people?q=${tag}`);
      await owner.getByLabel("Donation outcome").selectOption({ label: outcome });
      await owner.getByRole("button", { name: "Filter" }).click();
    };
    await filter("Deferred (not allowed to donate)");
    await expect(owner.locator("tr", { hasText: deferred })).toContainText("Deferred");
    await expect(owner.locator("tr", { hasText: donated })).toHaveCount(0);
    await filter("Donated");
    await expect(owner.locator("tr", { hasText: donated })).toContainText("Donated");
    await expect(owner.locator("tr", { hasText: deferred })).toHaveCount(0);
    // The CSV download keeps the filter.
    await expect(owner.getByRole("link", { name: "Download CSV" })).toHaveAttribute("href", /outcome=DONATED/);

    // The dashboard counts them, opens the list, and downloads the CSV.
    await owner.goto("/admin");
    const card = owner.locator(".admin-card", { has: owner.getByRole("heading", { name: "Blood donation, on the day" }) });
    await expect(card.getByRole("link", { name: "Deferred", exact: true })).toHaveAttribute("href", /type=donor&outcome=DEFERRED/);
    const csv = await owner.request.get(await card.getByRole("link", { name: "Deferred (CSV)" }).getAttribute("href") ?? "");
    const text = await csv.text();
    expect(text.split("\n")[0]).toContain("Donor status,Screening,Donation");
    expect(text).toContain(deferred);
    expect(text).not.toContain(donated);
    await card.getByRole("link", { name: "Deferred", exact: true }).click();
    await expect(owner.getByLabel("Donation outcome")).toHaveValue("DEFERRED");
    await owner.close();
  });

  test("a volunteer is marked as having served", async ({ page }) => {
    const name = `Served Helper${stamp()}`;
    await addWalkIn(page, null, { name, phone: phone(), donor: false, volunteer: true });
    await page.goto(`/admin/check-in?q=${encodeURIComponent(name)}`);
    const row = page.locator(".checkin__person", { hasText: name });
    await expect(row).toContainText("Volunteer");
    await row.getByRole("button", { name: "Check in as volunteer" }).click();
    await expect(row.getByRole("button", { name: "Checked in as volunteer ✓ (undo)" })).toBeVisible();
  });

  test("the walk-in form explains its problems", async ({ page }) => {
    await page.goto("/admin/check-in");
    // Skip the browser's own checks to reach the server's.
    await page.locator("form", { has: page.locator("#walkin-name") }).evaluate((form: HTMLFormElement) => (form.noValidate = true));
    await page.getByLabel("Full name").fill(" ");
    await page.getByLabel("Phone number").fill("123");
    await page.getByLabel("Giving blood", { exact: true }).uncheck();
    await page.getByRole("button", { name: "Add and check in" }).click();
    await expect(page.getByRole("status")).toHaveText("Please check the highlighted fields.");
    await expect(page.getByText("Tick donor, volunteer or both.")).toBeVisible();
    await expect(page.getByText("Confirm that the person agreed to their details being kept.")).toBeVisible();
    await expect(page.getByText(/valid Nigerian phone number/)).toBeVisible();
  });

  test("a walk-in whose phone is on record is the same person", async ({ page }) => {
    const number = phone();
    await addWalkIn(page, null, { name: `Returning Donor${stamp()}`, phone: number });
    const first = (await page.getByRole("status").textContent())!.match(/Reference (\S+)\./)![1];
    const renamed = `Returning Donor Renamed${stamp()}`;
    await addWalkIn(page, null, { name: renamed, phone: number });
    // One record, one reference; the latest name is kept.
    await expect(page.getByRole("status")).toContainText(`Reference ${first}.`);
    await page.goto(`/admin/check-in?q=${number}`);
    await expect(page.locator(".checkin__person")).toHaveCount(1);
    await expect(page.locator(".checkin__person")).toContainText(renamed);
  });

  test("the walk-in form keeps what was typed when something is wrong", async ({ page }) => {
    await page.goto("/admin/check-in");
    await page.getByLabel("Full name").fill("Kept Name");
    await page.getByLabel("Phone number").fill("123");
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Add and check in" }).click();
    await expect(page.getByText(/valid Nigerian phone number/)).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("Kept Name");
    await expect(page.getByLabel("Phone number")).toHaveValue("123");
  });
});

test.describe("people and outreach pickers", () => {
  test.use({ storageState: storageState("owner") });

  test("people can be filtered and opened", async ({ page }) => {
    const s = stamp();
    const donor = `Filter Donor${s}`;
    const helper = `Filter Helper${s}`;
    await addWalkIn(page, null, { name: donor, phone: phone() });
    await addWalkIn(page, null, { name: helper, phone: phone(), donor: false, volunteer: true });

    await page.goto("/admin/people");
    await page.locator("#q").fill(s);
    await page.locator("#type").selectOption({ label: "Blood donors" });
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByRole("link", { name: donor })).toBeVisible();
    await expect(page.getByRole("link", { name: helper })).toHaveCount(0);

    await page.locator("#type").selectOption({ label: "Volunteers" });
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByRole("link", { name: helper })).toBeVisible();
    await expect(page.getByRole("link", { name: donor })).toHaveCount(0);

    await page.locator("#outreach").selectOption({ label: "Everyone on record" });
    await page.locator("#type").selectOption({ label: "Anyone" });
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page).toHaveURL(/outreach=all/);
    await page.getByRole("link", { name: donor }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(donor);
  });

  test("the dashboard's outreach picker switches outreach", async ({ page }) => {
    const title = `E2E Picker ${stamp()}`;
    const id = await createOutreach(page, { title, slug: `e2e-picker-${stamp()}`, date: "2027-07-03", status: "Published" });
    await page.goto("/admin");
    await page.getByLabel("Outreach", { exact: true }).selectOption(id);
    await page.getByRole("button", { name: "Show" }).click();
    await expect(page).toHaveURL(new RegExp(`outreach=${id}`));
    await expect(page.locator(".admin-head")).toContainText(title);
  });
});

test.describe("outreach and service forms", () => {
  test.use({ storageState: storageState("owner") });

  test("refuses an end time before the start, and a web address in use", async ({ page }) => {
    await page.goto("/admin/outreaches/new");
    await page.locator("#title").fill("Backwards Times");
    await page.locator("#description").fill("Ends before it starts.");
    await page.locator("#date").fill("2027-09-04");
    await page.locator("#startTime").fill("14:00");
    await page.locator("#endTime").fill("09:00");
    await page.getByRole("button", { name: "Create outreach" }).click();
    await expect(page.getByText("The end time must be after the start time.")).toBeVisible();

    await page.goto("/admin/outreaches/new");
    await page.locator("#title").fill("Copycat");
    await page.locator("#slug").fill("blood-donation-drive-december-2026");
    await page.locator("#description").fill("Same address as the real one.");
    await page.locator("#date").fill("2027-09-04");
    await page.locator("#startTime").fill("09:00");
    await page.locator("#endTime").fill("12:00");
    await page.getByRole("button", { name: "Create outreach" }).click();
    await expect(page.getByText("Another outreach already uses that web address.")).toBeVisible();
  });

  test("French text and services are edited, hidden and removed", async ({ page, context, baseURL }) => {
    const s = stamp();
    const slug = `e2e-french-${s}`;
    const id = await createOutreach(page, { title: `E2E Eye Day ${s}`, slug, date: "2027-04-10", status: "Published" });

    await page.goto(`/admin/outreaches/${id}`);
    const details = page.locator("form", { has: page.locator("#title") });
    await openFrench(details);
    await page.locator("#outreach-fr-title").fill(`Journée des yeux ${s}`);
    await details.getByRole("button", { name: "Save outreach" }).click();
    await expect(page).toHaveURL(/\?saved=1$/);

    await page.locator("#name-new").fill("Eye tests");
    await page.locator("#description-new").fill("Free eye tests.");
    await page.getByRole("button", { name: "Add service" }).click();
    await expect(page).toHaveURL(/#services$/);

    const service = formWith(page, "Eye tests");
    await service.locator('input[name="description"]').fill("Free eye tests and reading glasses.");
    await service.getByRole("button", { name: "Save service" }).click();
    await eventually(page, `/outreaches/${slug}`, () => expect(page.getByText("Free eye tests and reading glasses.")).toBeVisible({ timeout: 1000 }));
    await context.addCookies([{ name: "hhb_lang", value: "fr", url: baseURL! }]);
    await page.goto(`/outreaches/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Journée des yeux ${s}`);
    await context.clearCookies({ name: "hhb_lang" });

    await page.goto(`/admin/outreaches/${id}`);
    await formWith(page, "Eye tests").getByLabel("Show on the site").uncheck();
    await formWith(page, "Eye tests").getByRole("button", { name: "Save service" }).click();
    await eventually(page, `/outreaches/${slug}`, () => expect(page.getByText("Free eye tests and reading glasses.")).toHaveCount(0, { timeout: 1000 }));

    await page.goto(`/admin/outreaches/${id}`);
    await formWith(page, "Eye tests").getByRole("button", { name: "Remove" }).click();
    await expect(formWith(page, "Eye tests")).toHaveCount(0);
  });
});

test.describe("results, photos and thank-you messages for a past outreach", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  const s = stamp();
  const title = `E2E Past Results ${s}`;
  const slug = `e2e-past-results-${s}`;
  let id = "";

  test("figures are filled in from check-in, then edited and removed", async ({ page }) => {
    id = await createOutreach(page, { title, slug, date: "2026-05-02", status: "Completed" });
    const donor = `Results Donor${s}`;
    await addWalkIn(page, id, { name: donor, phone: phone() });
    // A walk-in is checked in as they are added, which is all the site records about a donor.
    await expect(page.locator(".checkin__person", { hasText: donor })).toContainText("Donor · Attended");
    const helper = `Results Helper${s}`;
    await addWalkIn(page, id, { name: helper, phone: phone(), donor: false, volunteer: true });
    await page.locator(".checkin__person", { hasText: helper }).getByRole("button", { name: "Check in as volunteer" }).click();
    await expect(page.locator(".checkin__person", { hasText: helper }).getByRole("button", { name: "Checked in as volunteer ✓ (undo)" })).toBeVisible();

    await page.goto(`/admin/impact?outreach=${id}`);
    await page.getByRole("button", { name: "Fill in from check-in records" }).click();
    await expect(formWith(page, "People who came to give blood", "label").locator('input[name="value"]')).toHaveValue("1");
    await expect(formWith(page, "Volunteers who served", "label").locator('input[name="value"]')).toHaveValue("1");

    const donors = formWith(page, "People who came to give blood", "label");
    await donors.locator('input[name="value"]').fill("lots");
    await donors.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Enter the figure as a whole number.")).toBeVisible();

    await formWith(page, "People who came to give blood", "label").locator('input[name="value"]').fill("1,250");
    await formWith(page, "People who came to give blood", "label").getByRole("button", { name: "Save" }).click();
    await expect(formWith(page, "People who came to give blood", "label").locator('input[name="value"]')).toHaveValue("1250");

    await formWith(page, "Volunteers who served", "label").getByRole("button", { name: "Remove" }).click();
    await expect(formWith(page, "Volunteers who served", "label")).toHaveCount(0);

    await page.goto(`/outreaches/${slug}`);
    await expect(page.getByText("1,250").first()).toBeVisible();
  });

  test("a photo is added by link, captioned and removed", async ({ page }) => {
    await page.goto(`/admin/impact?outreach=${id}`);
    await page.getByText("Add a photo by link instead").click();
    await page.getByLabel("Photo link").fill("ftp://example.com/photo.jpg");
    await page.getByRole("button", { name: "Add by link" }).click();
    await expect(page.getByText("Enter a link to the photo, starting with https://")).toBeVisible();

    const link = `https://example.com/e2e-${s}.jpg`;
    await page.getByText("Add a photo by link instead").click();
    await page.getByLabel("Photo link").fill(link);
    await page.getByLabel("Caption", { exact: true }).fill("Donors resting");
    await page.getByRole("button", { name: "Add by link" }).click();
    const photo = page.locator(".admin-card form", { has: page.locator(`input[name="caption"][value="Donors resting"]`) });
    await expect(photo).toHaveCount(1);

    await photo.locator('input[name="caption"]').fill("Donors resting after giving blood");
    await photo.getByRole("button", { name: "Save" }).click();
    await expect(formWith(page, "Donors resting after giving blood", "caption")).toHaveCount(1);
    await page.goto(`/outreaches/${slug}`);
    await expect(page.locator(`img[src="${link}"]`)).toHaveAttribute("alt", "Donors resting after giving blood");

    await page.goto(`/admin/impact?outreach=${id}`);
    await formWith(page, "Donors resting after giving blood", "caption").getByRole("button", { name: "Remove" }).click();
    await expect(page.locator(`img[src="${link}"]`)).toHaveCount(0);
  });

  test("the thank-you goes to people who came, once it is over", async ({ page }) => {
    await page.goto(`/admin/outreaches/${id}`);
    await expect(page.getByRole("button", { name: "Send reminder" })).toBeDisabled();
    await page.getByRole("button", { name: "Send thank-you" }).click();
    await expect(page.getByText("2 messages recorded.")).toBeVisible();
  });
});

test.describe("enquiries", () => {
  test.use({ storageState: storageState("owner") });

  test("an enquiry is marked replied and reopened", async ({ page, browser }) => {
    const message = `Can I bring my children? ${stamp()}`;
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const form = await visitor.newPage();
    await form.goto("/contact");
    await form.getByLabel("Your name").fill("Parent Asking");
    await form.getByLabel("Phone number").fill(phone());
    await form.getByLabel("Message").fill(message);
    await form.getByRole("button", { name: "Send message" }).click();
    await expect(form.getByRole("status")).toBeVisible();
    await visitor.close();

    await page.goto("/admin/enquiries");
    const row = page.locator("tr", { hasText: message });
    await row.getByRole("button", { name: "Mark replied" }).click();
    await row.getByRole("button", { name: "Reopen" }).click();
    await expect(row.getByRole("button", { name: "Mark replied" })).toBeVisible();
  });
});
