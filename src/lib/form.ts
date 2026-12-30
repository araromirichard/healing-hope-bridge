import { Prisma } from "@prisma/client";
import { parseLines, parseTitled } from "./lines";

/** Small helpers for reading dashboard forms. */
export const str = (form: FormData, name: string, max = 300) => String(form.get(name) ?? "").trim().slice(0, max);
export const optional = (form: FormData, name: string, max = 300) => str(form, name, max) || null;
export const int = (form: FormData, name: string, fallback = 0) => {
  const n = Number(str(form, name, 12));
  return Number.isInteger(n) ? n : fallback;
};
/** A target: a whole number, null when left empty, or undefined when it is not one. */
export const target = (form: FormData, name: string): number | null | undefined => {
  const raw = str(form, name, 20).replace(/[,\s]/g, "");
  if (raw === "") return null;
  return /^\d{1,7}$/.test(raw) ? Number(raw) : undefined;
};
export const checked = (form: FormData, name: string) => form.get(name) === "on";

/** Only http(s) links and site-relative paths are accepted for links and images. */
export function safeUrl(value: string | null): string | null {
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Collects the French versions typed in a dashboard form (inputs named
 * "fr_<field>"). Empty fields are left out, so the site falls back to English.
 */
export function frenchFields(form: FormData, fields: { text?: readonly string[]; lines?: readonly string[]; titled?: readonly string[] }) {
  const fr: Record<string, Prisma.InputJsonValue> = {};
  for (const name of fields.text ?? []) {
    const value = str(form, `fr_${name}`, 1000);
    if (value) fr[name] = value;
  }
  for (const name of fields.lines ?? []) {
    const value = parseLines(str(form, `fr_${name}`, 3000));
    if (value.length) fr[name] = value;
  }
  for (const name of fields.titled ?? []) {
    const value = parseTitled(str(form, `fr_${name}`, 8000));
    if (value.length) fr[name] = value;
  }
  return Object.keys(fr).length ? fr : Prisma.JsonNull;
}
