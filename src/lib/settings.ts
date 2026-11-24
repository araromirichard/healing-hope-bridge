import { db } from "./db";

export const SETTING_KEYS = [
  "contactPhone",
  "contactWhatsapp",
  "contactEmail",
  "socialHandle",
  "facebookUrl",
  "instagramUrl",
  "youtubeUrl",
  "xUrl",
  "bankAccountName",
  "bankName",
  "bankAccountNumber",
  "bankNarration",
  "mostNeededItems",
  "alertEmails",
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];
export type Settings = Record<SettingKey, string>;

export async function getSettings(): Promise<Settings> {
  const rows = await db.siteSetting.findMany();
  const found = new Map(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(SETTING_KEYS.map((key) => [key, found.get(key) ?? ""])) as Settings;
}

/** Cash giving is only offered once the church has supplied all three account details. */
export const hasBankDetails = (s: Settings) => Boolean(s.bankAccountName && s.bankName && s.bankAccountNumber);
