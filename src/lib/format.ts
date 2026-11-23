import type { Locale } from "./i18n/fill";
import { TIME_ZONE } from "./site";

const TAG: Record<Locale, string> = { en: "en-GB", fr: "fr-FR" };
const fmt = (locale: Locale, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(TAG[locale], { timeZone: TIME_ZONE, ...options });

/** "Saturday, 19 December 2026" / "samedi 19 décembre 2026" */
export const formatDate = (d: Date, locale: Locale = "en") => fmt(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);

/** "Sat, 19 December 2026" */
export const formatDateShort = (d: Date, locale: Locale = "en") => fmt(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(d);

/** "19 Dec 2026" */
export const formatDateCompact = (d: Date, locale: Locale = "en") => fmt(locale, { day: "numeric", month: "short", year: "numeric" }).format(d);

/** "8:00 am" / "08:00" */
export const formatTime = (d: Date, locale: Locale = "en") =>
  locale === "fr"
    ? fmt(locale, { hour: "2-digit", minute: "2-digit", hour12: false }).format(d)
    : fmt(locale, { hour: "numeric", minute: "2-digit", hour12: true }).format(d).toLowerCase();

/** "19 Dec 2026, 8:00 am" */
export const formatDateTime = (d: Date, locale: Locale = "en") => `${formatDateCompact(d, locale)}, ${formatTime(d, locale)}`;

export const formatNumber = (n: number, locale: Locale = "en") => new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-NG").format(n);

/** Last part of an address, for short labels: "Sangotedo, Lagos". */
export function shortArea(address: string) {
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.slice(-2).join(", ");
}
