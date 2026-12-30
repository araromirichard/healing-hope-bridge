import type { Participation } from "@prisma/client";

export type AttendanceRow = Pick<Participation, "isDonor" | "isVolunteer" | "isPatient" | "isWalkIn" | "donorStatus" | "checkedInAt" | "served">;

/**
 * Whether someone was at the outreach in any role. Volunteers marked as served
 * and patients registered at the desk were there even without a check-in: a
 * donor no-show has no arrival time, but may still have served or been seen.
 */
export const wasThere = (p: AttendanceRow) => p.checkedInAt !== null || p.served || p.isPatient || (p.isDonor && p.donorStatus === "ATTENDED");

/** What someone did on the day, not what they signed up for: "Donor + volunteer". */
export function rolesTaken(p: AttendanceRow) {
  const roles = [p.isDonor && p.donorStatus === "ATTENDED" && "donor", p.isVolunteer && p.served && "volunteer", p.isPatient && "patient"].filter((r) => typeof r === "string");
  if (roles.length === 0) return "Checked in, role not marked";
  const text = roles.join(" + ");
  return text[0].toUpperCase() + text.slice(1) + (roles.length === 1 ? " only" : "");
}

const ROLE_ORDER = ["Donor only", "Volunteer only", "Patient only", "Donor + volunteer", "Donor + patient", "Volunteer + patient", "Donor + volunteer + patient", "Checked in, role not marked"];

/**
 * One outreach's attendance. `came`, `noShow` and `notRecorded` count each
 * person once and add up to `total`. Donors, volunteers and patients overlap.
 */
export function attendance(rows: AttendanceRow[]) {
  const count = (test: (p: AttendanceRow) => boolean) => rows.filter(test).length;
  const donorIs = (status: AttendanceRow["donorStatus"]) => count((p) => p.isDonor && p.donorStatus === status);
  const absent = (p: AttendanceRow) => !wasThere(p) && p.isDonor && p.donorStatus === "NO_SHOW";
  return {
    total: rows.length,
    walkIns: count((p) => p.isWalkIn),
    came: count(wasThere),
    /** Everyone who came, each in exactly one row, so these add up to `came`. */
    byRoles: ROLE_ORDER.map((role): [string, number] => [role, count((p) => wasThere(p) && rolesTaken(p) === role)]).filter(([, n]) => n > 0),
    noShow: count(absent),
    notRecorded: count((p) => !wasThere(p) && !absent(p)),
    donors: { total: count((p) => p.isDonor), arrived: donorIs("ATTENDED"), noShow: donorIs("NO_SHOW"), notRecorded: donorIs("PLEDGED") },
    volunteers: { total: count((p) => p.isVolunteer), served: count((p) => p.isVolunteer && p.served) },
    patients: count((p) => p.isPatient),
  };
}
