import type { Metadata } from "next";
import type { Messages } from "./en";
import { getI18n } from "./server";

type PageKey = Exclude<keyof Messages["meta"], "siteTitle" | "siteDescription">;

/** Title and description for a page, in the visitor's language. */
export async function pageMetadata(page: PageKey, extra: Metadata = {}): Promise<Metadata> {
  const { m } = await getI18n();
  const { title, description } = m.meta[page];
  return { title, ...(description ? { description } : {}), ...extra };
}
