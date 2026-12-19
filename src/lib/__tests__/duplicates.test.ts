import type { Participation } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { combineParticipations, findDuplicatePairs, nameWords } from "../duplicates";

const person = (id: string, fullName: string, phone: string | null = null, email: string | null = null) => ({ id, fullName, phone, email });

describe("finding possible duplicates", () => {
  it("reads names in any order and case, ignoring punctuation", () => {
    expect(nameWords("OKAFOR  Ngozi.")).toEqual(["okafor", "ngozi"]);
  });

  it("flags the same name in another order as one to check", () => {
    const pairs = findDuplicatePairs([person("1", "Ngozi Okafor", null, "ngozi@x.test"), person("2", "OKAFOR NGOZI", "+2348030000001", "other@x.test")]);
    expect(pairs).toEqual([{ a: "1", b: "2", confidence: "check", reasons: ["Same name"] }]);
  });

  it("is very likely the same when the email and name agree", () => {
    const [pair] = findDuplicatePairs([person("1", "Bello Tunde", null, "Tunde@x.test"), person("2", "Tunde Bello", "+2348030000002", "tunde@x.test ")]);
    expect(pair.confidence).toBe("likely");
    expect(pair.reasons).toEqual(["Same email", "Same name"]);
  });

  it("catches a name inside a longer one, and phones a digit apart", () => {
    const [pair] = findDuplicatePairs([person("1", "Eze Chinedu", "+2348030000013", "c@x.test"), person("2", "Eze Chinedu Ikenna", "+2348030000023", "c@x.test")]);
    expect(pair.confidence).toBe("likely");
    expect(pair.reasons).toEqual(["Same email", "One name contains the other", "Phone numbers one digit apart"]);
  });

  it("ignores a near phone on its own, a shared surname, and pairs kept apart", () => {
    expect(findDuplicatePairs([person("1", "Ada Obi", "+2348031111111"), person("2", "Tunde Bello", "+2348031111112")])).toEqual([]);
    expect(findDuplicatePairs([person("1", "Ada Obi"), person("2", "Chidi Obi")])).toEqual([]);
    expect(findDuplicatePairs([person("1", "Ada Obi"), person("2", "Obi Ada")], [{ personAId: "1", personBId: "2" }])).toEqual([]);
  });

  it("lists the very likely ones first", () => {
    const pairs = findDuplicatePairs([person("1", "Ada Obi"), person("2", "Obi Ada"), person("3", "Tolu Ade", null, "t@x.com"), person("4", "Ade Tolu", null, "t@x.com")]);
    expect(pairs.map((p) => p.confidence)).toEqual(["likely", "check"]);
  });
});

describe("combining one outreach's sign-ups", () => {
  const base: Participation = {
    id: "p",
    personId: "x",
    outreachId: "o",
    isDonor: false,
    donorNumber: null,
    isVolunteer: false,
    isPatient: false,
    patientServices: [],
    firstTimeDonor: null,
    donorStatus: "PLEDGED",
    screeningStatus: "NOT_SCREENED",
    donationStatus: "NOT_STARTED",
    packageCollectedAt: null,
    registeredAt: null,
    sheetEmailStatus: null,
    checkedInAt: null,
    isWalkIn: false,
    assignedTeamId: null,
    served: false,
    createdAt: new Date(),
  };

  it("keeps every part taken, the furthest the day got, and the earliest dates", () => {
    const early = new Date("2026-12-19T08:00:00Z");
    const late = new Date("2026-12-19T10:00:00Z");
    const data = combineParticipations(
      { ...base, isVolunteer: true, donorNumber: "BD-1", checkedInAt: late },
      { ...base, isDonor: true, isPatient: true, patientServices: ["MEDICAL"], donorNumber: "BD-2", donorStatus: "ATTENDED", screeningStatus: "DEFERRED", checkedInAt: early },
    );
    expect(data).toMatchObject({ isDonor: true, isVolunteer: true, isPatient: true, patientServices: ["MEDICAL"], donorNumber: "BD-1", donorStatus: "ATTENDED", screeningStatus: "DEFERRED", checkedInAt: early });
  });
});
