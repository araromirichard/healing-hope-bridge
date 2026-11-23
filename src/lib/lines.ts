import type { TitledText } from "./outreach";

/** One item per line, blank lines dropped. */
export const parseLines = (text: string, max = 40) =>
  text.split(/\r?\n/).map((line) => line.trim().slice(0, 300)).filter(Boolean).slice(0, max);

/**
 * "Title | Text" per line, as typed in the dashboard. A line without a bar
 * becomes a title with empty text.
 */
export function parseTitled(text: string, max = 40): TitledText[] {
  return parseLines(text, max).map((line) => {
    const bar = line.indexOf("|");
    return bar === -1 ? { title: line, text: "" } : { title: line.slice(0, bar).trim(), text: line.slice(bar + 1).trim() };
  }).filter((item) => item.title);
}

export const formatTitled = (items: TitledText[]) => items.map((item) => `${item.title} | ${item.text}`).join("\n");

/** "Blood Donation Drive" → "blood-donation-drive" */
export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
