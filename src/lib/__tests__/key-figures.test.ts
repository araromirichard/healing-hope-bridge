import { describe, expect, it } from "vitest";
import { keyFigures, reportingRange, type KeyFigureRow } from "../key-figures";

const row = (over: Partial<KeyFigureRow>): KeyFigureRow => ({ isDonor: false, isVolunteer: false, isPatient: false, donorStatus: "PLEDGED", screeningStatus: "NOT_SCREENED", donationStatus: "NOT_STARTED", firstTimeDonor: null, person: { age: null, ageRange: null }, assignedTeam: null, ...over });
const visitor = (age: number | null, ageRange: string | null) => row({ isPatient: true, person: { age, ageRange } });
const none = [{ targetVisitors: null, targetDonors: null }];

describe("key figures", () => {
  it("places exact ages at each edge", () => {
    expect([12, 13, 19, 20, 30, 31, 40, 41, 50, 51].map((age) => reportingRange({ age, ageRange: null }))).toEqual(["0-12", "13-19", "13-19", "20-30", "20-30", "31-40", "31-40", "41-50", "41-50", "51+"]);
  });

  it("never guesses an old range that straddles two, and loses nobody", () => {
    const { visitors } = keyFigures([visitor(null, "13-17"), visitor(null, "65+"), visitor(null, "25-34"), visitor(33, "25-34"), visitor(null, null)], [], none);
    expect(Object.fromEntries(visitors.ages)).toMatchObject({ "13 to 19": 1, "31 to 40": 1, "Over 50": 1, "20 to 30": 0 });
    expect(visitors.oldAges).toEqual([["25 to 34", 1]]);
    expect([...visitors.ages, ...visitors.oldAges].reduce((n, [, c]) => n + c, visitors.ageUnknown)).toBe(visitors.registered);
  });

  it("counts blood given, rejected at screening and first-timers who gave", () => {
    const came = { isDonor: true, donorStatus: "ATTENDED" } as const;
    const { donors } = keyFigures([row({ ...came, screeningStatus: "PASSED", donationStatus: "DONATED", firstTimeDonor: true }), row({ ...came, screeningStatus: "PASSED", donationStatus: "DONATED" }), row({ ...came, screeningStatus: "DEFERRED", firstTimeDonor: true }), row({ isDonor: true, donorStatus: "NO_SHOW" })], [], none);
    expect(donors).toEqual({ target: null, registered: 4, donated: 2, rejected: 1, firstTime: 1 });
  });

  it("adds outreaches together, and tells nothing entered from none", () => {
    const { visitors, donors } = keyFigures([], [{ label: "Eye checks", value: 100 }, { label: "Eye checks", value: 22 }, { label: "Glasses given", value: 0 }], [{ targetVisitors: 300, targetDonors: null }, { targetVisitors: 200, targetDonors: null }]);
    expect(visitors).toMatchObject({ target: 500, eyeChecks: 122, glasses: 0, breastExams: null });
    expect(donors.target).toBeNull();
  });
});
