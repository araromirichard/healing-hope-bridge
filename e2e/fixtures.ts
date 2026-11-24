import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";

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
      await use(address);
    },
    { auto: true },
  ],
});
