import { expect, test as setup } from "./fixtures";
import { type Role, USERS, storageState } from "./env";

// Signs in once per role and saves the session for the dashboard tests.
for (const role of Object.keys(USERS) as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    const user = USERS[role];
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    // The first sign-in on a cold server can take a while (bcrypt plus first render).
    // Each role lands on the first page it can use.
    await expect(page).toHaveURL(/\/admin(\/check-in|\/patients)?$/, { timeout: 20_000 });
    await page.context().storageState({ path: storageState(role) });
  });
}
