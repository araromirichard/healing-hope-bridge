import type { Participation } from "@prisma/client";
import { AGE_RANGES, AGE_RANGE_LABELS, OLD_AGE_RANGES, type AgeRange } from "./validation";

export type KeyFigureRow = Pick<Participation, "isDonor" | "isVolunteer" | "isPatient" | "donorStatus" | "screeningStatus" | "donationStatus" | "firstTimeDonor"> & {
  person: { age: number | null; ageRange: string | null };
  assignedTeam: { name: string } | null;
};

const UPPER: [number, AgeRange][] = [[12, "0-12"], [19, "13-19"], [30, "20-30"], [40, "31-40"], [50, "41-50"]];
/** Old ranges that sit wholly inside one of today's. The others straddle two, so they are never guessed. */
const INSIDE: Record<string, AgeRange> = { "13-17": "13-19", "55-64": "51+", "65+": "51+" };

/** The reporting age range: from the exact age where known, else the range recorded. */
export function reportingRange({ age, ageRange }: KeyFigureRow["person"]): string | null {
  if (age !== null) return UPPER.find(([max]) => age <= max)?.[1] ?? "51+";
  return ageRange && (INSIDE[ageRange] ?? ageRange);
}

/** The figures the team reports on, for one outreach or for several together. */
export function keyFigures(rows: KeyFigureRow[], stats: { label: string; value: number }[], targets: { targetVisitors: number | null; targetDonors: number | null }[]) {
  const visitors = rows.filter((p) => p.isPatient);
  const donors = rows.filter((p) => p.isDonor);
  const donated = donors.filter((p) => p.donorStatus === "ATTENDED" && p.donationStatus === "DONATED");
  const volunteers = rows.filter((p) => p.isVolunteer);
  /** Null when nothing was entered, which is not the same as none. */
  const sum = (values: (number | null)[]) => {
    const known = values.filter((v) => v !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  };
  const stat = (label: string) => sum(stats.filter((s) => s.label.toLowerCase() === label.toLowerCase()).map((s) => s.value));
  const inRange = (range: string | null) => visitors.filter((p) => reportingRange(p.person) === range).length;

  const teams = new Map<string, number>();
  for (const p of volunteers) teams.set(p.assignedTeam?.name ?? "Not assigned", (teams.get(p.assignedTeam?.name ?? "Not assigned") ?? 0) + 1);

  return {
    visitors: {
      target: sum(targets.map((t) => t.targetVisitors)),
      registered: visitors.length,
      ages: AGE_RANGES.map((r): [string, number] => [AGE_RANGE_LABELS[r], inRange(r)]),
      /** Recorded in the old ranges that cannot be placed in today's. */
      oldAges: OLD_AGE_RANGES.filter((r) => !INSIDE[r])
        .map((r): [string, number] => [AGE_RANGE_LABELS[r], inRange(r)])
        .filter(([, n]) => n > 0),
      ageUnknown: inRange(null),
      breastExams: stat("Breast examinations"),
      eyeChecks: stat("Eye checks"),
      glasses: stat("Glasses given"),
    },
    donors: {
      target: sum(targets.map((t) => t.targetDonors)),
      registered: donors.length,
      donated: donated.length,
      rejected: donors.filter((p) => p.donorStatus === "ATTENDED" && p.screeningStatus === "DEFERRED").length,
      /** Anyone who did not say it was their first time counts as having given before. */
      firstTime: donated.filter((p) => p.firstTimeDonor === true).length,
    },
    volunteers: { total: volunteers.length, teams: [...teams.entries()].sort((a, b) => b[1] - a[1]) },
  };
}
