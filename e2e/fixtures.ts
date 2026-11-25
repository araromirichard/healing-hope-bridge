import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";

/** The cookie the site sets once a visitor has seen the first-visit privacy notice. */
export const SEEN_PRIVACY = { name: "hhb_privacy", value: "1", domain: "localhost", path: "/" };
/** A signed-out visitor who has already seen the privacy notice, for contexts a test opens itself. */
export const VISITOR = { cookies: [{ ...SEEN_PRIVACY, expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const }], origins: [] };

/** A made-up client address, so each test gets its own rate-limit allowance. */
export const freshAddress = () => `10.${rand()}.${rand()}.${rand()}`;
const rand = () => Math.floor(Math.random() * 254) + 1;

/**
 * The app rate-limits sign-ins and public forms per address (x-forwarded-for).
 * Every test runs from its own address so reruns against a running server, and
 * tests running side by side, never trip the limits by accident. The rate-limit
 * tests themselves reuse one address on purpose.
 */
export const test = base.extend<{ address: string }>({
  address: [
    async ({ context }, use) => {
      const address = freshAddress();
      await context.setExtraHTTPHeaders({ "x-forwarded-for": address });
      // Tests start as a visitor who has already seen the privacy notice, so it
      // does not cover the page. privacy.spec.ts clears this to test the notice.
      await context.addCookies([SEEN_PRIVACY]);
      await use(address);
    },
    { auto: true },
  ],
});
