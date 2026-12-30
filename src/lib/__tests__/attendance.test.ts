import { describe, expect, it } from "vitest";
import { attendance, type AttendanceRow } from "../attendance";

const row = (over: Partial<AttendanceRow>): AttendanceRow => ({ isDonor: false, isVolunteer: false, isPatient: false, isWalkIn: false, donorStatus: "PLEDGED", checkedInAt: null, served: false, ...over });
const at = new Date("2026-12-19T09:00:00Z");

describe("attendance", () => {
  it("counts each person once, so the totals add up", () => {
    const a = attendance([
      row({ isDonor: true, donorStatus: "ATTENDED", checkedInAt: at }),
      row({ isDonor: true, donorStatus: "NO_SHOW" }),
      row({ isDonor: true }),
      row({ isVolunteer: true }),
      row({ isPatient: true, isWalkIn: true, checkedInAt: at }),
    ]);
    expect(a).toMatchObject({ total: 5, walkIns: 1, came: 2, noShow: 1, notRecorded: 2 });
    expect(a.came + a.noShow + a.notRecorded).toBe(a.total);
    expect(a.donors).toEqual({ total: 3, arrived: 1, noShow: 1, notRecorded: 1 });
  });

  it("counts a donor marked as arrived as there, even with no check-in time", () => {
    expect(attendance([row({ isDonor: true, donorStatus: "ATTENDED" })])).toMatchObject({ came: 1, notRecorded: 0, byRoles: [["Donor only", 1]] });
  });

  it("puts everyone who came in exactly one row by what they did", () => {
    const donor = { isDonor: true, donorStatus: "ATTENDED", checkedInAt: at } as const;
    const helper = { isVolunteer: true, served: true } as const;
    const a = attendance([row(donor), row(helper), row({ ...donor, ...helper }), row({ ...donor, ...helper, isPatient: true }), row({ isDonor: true, ...helper, checkedInAt: at }), row({ isDonor: true, donorStatus: "NO_SHOW" })]);
    expect(a.byRoles).toEqual([["Donor only", 1], ["Volunteer only", 2], ["Donor + volunteer", 1], ["Donor + volunteer + patient", 1]]);
    expect(a.byRoles.reduce((n, [, c]) => n + c, 0)).toBe(a.came);
  });

  it("counts volunteers who served without a check-in as there", () => {
    expect(attendance([row({ isVolunteer: true, served: true })])).toMatchObject({ came: 1, notRecorded: 0, volunteers: { total: 1, served: 1 } });
  });

  it("counts a donor no-show who served or was a patient as there, but not as a donor", () => {
    const a = attendance([row({ isDonor: true, isVolunteer: true, served: true, donorStatus: "NO_SHOW" }), row({ isDonor: true, isPatient: true, donorStatus: "NO_SHOW" })]);
    expect(a).toMatchObject({ came: 2, noShow: 0, donors: { arrived: 0, noShow: 2 } });
  });
});
