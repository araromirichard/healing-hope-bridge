import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect } from "./fixtures";

/** A small real photo for upload tests. */
export const testPhoto = (width = 1200, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: { r: 0, g: 128, b: 128 } } })
    .jpeg()
    .toBuffer();

export type NewOutreach = { title: string; slug: string; date: string; status: "Draft" | "Published" | "Completed" };

/** Creates an outreach through the dashboard form and returns its id. */
export async function createOutreach(page: Page, outreach: NewOutreach) {
  await page.goto("/admin/outreaches/new");
  // By id: each field also has a French twin with a similar label.
  await page.locator("#title").fill(outreach.title);
  await page.locator("#slug").fill(outreach.slug);
  await page.locator("#description").fill(`${outreach.title}, created by the browser tests.`);
  await page.locator("#date").fill(outreach.date);
  await page.locator("#status").selectOption({ label: outreach.status });
  await page.locator("#startTime").fill("09:00");
  await page.locator("#endTime").fill("13:00");
  await page.getByRole("button", { name: "Create outreach" }).click();
  await expect(page).toHaveURL(/\/admin\/outreaches\/[a-z0-9]+\?saved=1$/);
  return new URL(page.url()).pathname.split("/").pop()!;
}
