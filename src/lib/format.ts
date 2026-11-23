import { TIME_ZONE } from "./site";

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...options });

/** "Saturday, 19 December 2026" */
export const formatDate = (d: Date) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);

/** "Sat, 19 December 2026" */
export const formatDateShort = (d: Date) =>
  fmt({ weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(d);

/** "19 Dec 2026" */
export const formatDateCompact = (d: Date) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(d);

/** "8:00 am" */
export const formatTime = (d: Date) =>
  fmt({ hour: "numeric", minute: "2-digit", hour12: true }).format(d).toLowerCase();

/** "19 Dec 2026, 8:00 am" */
export const formatDateTime = (d: Date) => `${formatDateCompact(d)}, ${formatTime(d)}`;

export const formatNumber = (n: number) => new Intl.NumberFormat("en-NG").format(n);

/** Last part of an address, for short labels: "Sangotedo, Lagos". */
export function shortArea(address: string) {
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.slice(-2).join(", ");
}
