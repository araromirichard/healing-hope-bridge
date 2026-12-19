import { describe, expect, it } from "vitest";
import { nextOpening, withinEventHours } from "../team-access";

// Lagos is UTC+1 all year.
const lagos = (local: string) => new Date(`${local}:00+01:00`);
const outreach = [lagos("2026-12-19T08:00")];

describe("withinEventHours", () => {
  it("is open from 8:00 am to 4:00 pm on an outreach day", () => {
    expect(withinEventHours(lagos("2026-12-19T08:00"), outreach)).toBe(true);
    expect(withinEventHours(lagos("2026-12-19T15:59"), outreach)).toBe(true);
  });

  it("is closed before 8, from 4 pm, and on other days", () => {
    expect(withinEventHours(lagos("2026-12-19T07:59"), outreach)).toBe(false);
    expect(withinEventHours(lagos("2026-12-19T16:00"), outreach)).toBe(false);
    expect(withinEventHours(lagos("2026-12-18T12:00"), outreach)).toBe(false);
    expect(withinEventHours(lagos("2026-12-19T12:00"), [])).toBe(false);
  });

  it("goes by the Lagos day, not the server's", () => {
    // 23:30 UTC on the 18th is 00:30 on the 19th in Lagos, still before opening.
    expect(withinEventHours(new Date("2026-12-18T23:30:00Z"), outreach)).toBe(false);
    // 07:30 UTC is 08:30 in Lagos.
    expect(withinEventHours(new Date("2026-12-19T07:30:00Z"), outreach)).toBe(true);
  });
});

describe("nextOpening", () => {
  it("is 8:00 am on the next outreach day, until that day closes", () => {
    expect(nextOpening(lagos("2026-12-18T20:00"), outreach)).toEqual(lagos("2026-12-19T08:00"));
    expect(nextOpening(lagos("2026-12-19T10:00"), outreach)).toEqual(lagos("2026-12-19T08:00"));
    expect(nextOpening(lagos("2026-12-19T16:30"), outreach)).toBeNull();
  });

  it("skips outreaches that are over", () => {
    expect(nextOpening(lagos("2026-12-20T09:00"), [...outreach, lagos("2027-01-16T09:00")])).toEqual(lagos("2027-01-16T08:00"));
  });
});

describe("dashboardOpen", () => {
  it("lets the super admin and the medical lead in at any time", async () => {
    const { dashboardOpen } = await import("../team-access");
    // 3 am on a day with no outreach: no database lookup is needed for these two.
    const night = new Date("2026-12-10T02:00:00Z");
    expect(await dashboardOpen({ role: "OWNER" }, night)).toBe(true);
    expect(await dashboardOpen({ role: "MEDICAL_LEAD" }, night)).toBe(true);
    expect(await dashboardOpen({ role: "DESK", accessExtendedUntil: new Date("2026-12-11T00:00:00Z") }, night)).toBe(true);
  });

  it("lets a team login marked any time in outside outreach hours", async () => {
    const { dashboardOpen } = await import("../team-access");
    expect(await dashboardOpen({ role: "DESK", anyTime: true }, new Date("2026-12-10T02:00:00Z"))).toBe(true);
  });
});
