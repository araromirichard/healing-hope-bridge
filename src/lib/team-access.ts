import { cache } from "react";
import { db } from "./db";
import { TIME_ZONE } from "./site";

/**
 * When team logins can use the dashboard: on the day of an outreach, from
 * 8:00 am to 4:00 pm Lagos time, or until the super admin has extended their
 * access. The super admin, the Medical lead and overseers can sign in at any time. My account stays open at all times, so someone
 * sent a temporary password can change it before the day.
 */
export const OPENS_AT = 8;
export const CLOSES_AT = 16;

/** "2026-12-19" for a moment, in Lagos. */
const lagosDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);
const lagosHour = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(d));

/** 8:00 am Lagos (UTC+1, no daylight saving) on the day of `d`. */
const openingOn = (d: Date) => new Date(`${lagosDay(d)}T${String(OPENS_AT).padStart(2, "0")}:00:00+01:00`);

/** Outreaches that count as event days: announced ones, not drafts. */
const outreachDays = cache(async () => {
  const from = new Date(Date.now() - 2 * 864e5);
  const outreaches = await db.outreach.findMany({ where: { status: { in: ["PUBLISHED", "COMPLETED"] }, startsAt: { gte: from } }, select: { startsAt: true }, orderBy: { startsAt: "asc" } });
  return outreaches.map((o) => o.startsAt);
});

/** Whether `now` is within outreach-day hours, given the outreach start times. */
export function withinEventHours(now: Date, starts: Date[]): boolean {
  const hour = lagosHour(now);
  return hour >= OPENS_AT && hour < CLOSES_AT && starts.some((s) => lagosDay(s) === lagosDay(now));
}

/** When the dashboard next opens for team logins, or null when no outreach is coming. */
export function nextOpening(now: Date, starts: Date[]): Date | null {
  for (const start of starts) {
    const opens = openingOn(start);
    const closes = new Date(opens.getTime() + (CLOSES_AT - OPENS_AT) * 3600e3);
    if (closes > now) return opens;
  }
  return null;
}

/** Roles that come with the dashboard rather than being made under Roles. They can sign in at any time. */
const BUILT_IN = ["OWNER", "MEDICAL_LEAD", "OVERSEER"];
export const isBuiltIn = (role: string) => BUILT_IN.includes(role);

type Login = { role: string; accessExtendedUntil?: Date | null; anyTime?: boolean };

/** Whether this login can use the dashboard right now. */
export async function dashboardOpen(admin: Login, now = new Date()): Promise<boolean> {
  if (isBuiltIn(admin.role) || admin.anyTime) return true;
  if (admin.accessExtendedUntil && admin.accessExtendedUntil > now) return true;
  return withinEventHours(now, await outreachDays());
}

export async function nextOpeningFor(now = new Date()) {
  return nextOpening(now, await outreachDays());
}
