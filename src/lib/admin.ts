import type { DonationStatus, DonorStatus, GiftCategory, Prisma, ScreeningStatus } from "@prisma/client";
import { db } from "./db";
import { normalisePhone } from "./phone";
import { TIME_ZONE } from "./site";

export const DONOR_STATUS_LABELS: Record<DonorStatus, string> = {
  PLEDGED: "Pledged",
  ATTENDED: "Attended",
  NO_SHOW: "No-show",
};

/** Words used in the hospital's list, the same as the church's Donor Registrations sheet. */
export const ATTENDANCE_LABELS: Record<DonorStatus, string> = { PLEDGED: "Not arrived", ATTENDED: "Arrived", NO_SHOW: "No-show" };
export const SCREENING_LABELS: Record<ScreeningStatus, string> = { NOT_SCREENED: "Not screened", PASSED: "Passed", DEFERRED: "Deferred" };
export const DONATION_LABELS: Record<DonationStatus, string> = { NOT_STARTED: "Not started", DONATED: "Donated", NOT_COMPLETED: "Not completed" };

export const GIFT_LABELS: Record<GiftCategory, string> = { FOOD: "Food", CLOTHES: "Clothes", CASH: "Cash" };

/** Outreaches for the dashboard's picker, and the one currently selected. */
export async function pickOutreach(requestedId?: string) {
  const outreaches = await db.outreach.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true, startsAt: true, endsAt: true, status: true, targetVisitors: true, targetDonors: true } });
  const now = new Date();
  const upcoming = [...outreaches].reverse().find((o) => o.endsAt >= now && o.status !== "DRAFT");
  const selected = outreaches.find((o) => o.id === requestedId) ?? upcoming ?? outreaches[0] ?? null;
  return { outreaches, selected };
}

export type PeopleFilter = {
  /** An outreach id, or undefined for everyone on record. */
  outreachId?: string;
  q?: string;
  type?: "donor" | "volunteer" | "giver" | "patient" | "";
  status?: DonorStatus | "";
  /** What happened at screening and donation, for donors who came. */
  outcome?: DonationOutcome | "";
};

/** How a donor's day ended, from what was recorded at Check-in. */
export const DONATION_OUTCOMES = {
  DONATED: "Donated",
  DEFERRED: "Deferred (not allowed to donate)",
  NOT_COMPLETED: "Did not complete the donation",
  PASSED: "Passed screening, not donated yet",
  NOT_SCREENED: "Arrived, not screened yet",
} as const;
export type DonationOutcome = keyof typeof DONATION_OUTCOMES;

const OUTCOME_WHERE: Record<DonationOutcome, Prisma.ParticipationWhereInput> = {
  DONATED: { donationStatus: "DONATED" },
  DEFERRED: { screeningStatus: "DEFERRED" },
  NOT_COMPLETED: { donationStatus: "NOT_COMPLETED" },
  PASSED: { screeningStatus: "PASSED", donationStatus: "NOT_STARTED" },
  NOT_SCREENED: { donorStatus: "ATTENDED", screeningStatus: "NOT_SCREENED" },
};

/** The outcome of one donor participation, for badges. Null until they arrive. */
export function donationOutcome(p: { donorStatus: DonorStatus; screeningStatus: ScreeningStatus; donationStatus: DonationStatus }): DonationOutcome | null {
  if (p.donorStatus !== "ATTENDED") return null;
  if (p.donationStatus === "DONATED") return "DONATED";
  if (p.screeningStatus === "DEFERRED") return "DEFERRED";
  if (p.donationStatus === "NOT_COMPLETED") return "NOT_COMPLETED";
  if (p.screeningStatus === "PASSED") return "PASSED";
  return "NOT_SCREENED";
}

/** One place for the People list and its CSV export, so both always agree. */
export function peopleWhere({ outreachId, q, type, status, outcome }: PeopleFilter): Prisma.PersonWhereInput {
  const and: Prisma.PersonWhereInput[] = [];

  if (outreachId) {
    const inOutreach: Prisma.PersonWhereInput[] = [{ participations: { some: { outreachId } } }, { gifts: { some: { outreachId } } }];
    if (type === "donor") and.push({ participations: { some: { outreachId, isDonor: true } } });
    else if (type === "volunteer") and.push({ participations: { some: { outreachId, isVolunteer: true } } });
    else if (type === "giver") and.push({ gifts: { some: { outreachId } } });
    else if (type === "patient") and.push({ participations: { some: { outreachId, isPatient: true } } });
    else and.push({ OR: inOutreach });
    if (status) and.push({ participations: { some: { outreachId, isDonor: true, donorStatus: status } } });
    if (outcome) and.push({ participations: { some: { outreachId, isDonor: true, ...OUTCOME_WHERE[outcome] } } });
  } else {
    if (type === "donor") and.push({ participations: { some: { isDonor: true } } });
    else if (type === "volunteer") and.push({ volunteer: { isNot: null } });
    else if (type === "giver") and.push({ gifts: { some: {} } });
    else if (type === "patient") and.push({ participations: { some: { isPatient: true } } });
    if (status) and.push({ participations: { some: { isDonor: true, donorStatus: status } } });
    if (outcome) and.push({ participations: { some: { isDonor: true, ...OUTCOME_WHERE[outcome] } } });
  }

  const term = q?.trim();
  if (term) {
    const phone = normalisePhone(term);
    const digits = term.replace(/\D/g, "").replace(/^0/, "");
    and.push({
      OR: [
        { fullName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { reference: { contains: term.toUpperCase().replace(/\s/g, "") } },
        { participations: { some: { donorNumber: { contains: term.toUpperCase().replace(/\s/g, "") } } } },
        ...(phone ? [{ phone }] : digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
      ],
    });
  }

  return and.length ? { AND: and } : {};
}

export const personInclude = (outreachId?: string) =>
  ({
    participations: { where: outreachId ? { outreachId } : undefined, include: { assignedTeam: true, outreach: { select: { title: true } } }, orderBy: { createdAt: "desc" } },
    volunteer: { include: { preferredTeam: true } },
    gifts: { where: outreachId ? { outreachId } : undefined, orderBy: { createdAt: "desc" } },
  }) satisfies Prisma.PersonInclude;

export type PersonRow = Prisma.PersonGetPayload<{ include: ReturnType<typeof personInclude> }>;

/** Reads a list filter from the URL, ignoring anything unexpected. */
export function parsePeopleFilter(params: Record<string, string | string[] | undefined>): Omit<PeopleFilter, "outreachId"> {
  const one = (key: string) => (Array.isArray(params[key]) ? params[key]?.[0] : params[key]) ?? "";
  const type = one("type");
  const status = one("status");
  const outcome = one("outcome");
  return {
    q: one("q").slice(0, 100),
    type: type === "donor" || type === "volunteer" || type === "giver" || type === "patient" ? type : "",
    status: status in DONOR_STATUS_LABELS ? (status as DonorStatus) : "",
    outcome: outcome in DONATION_OUTCOMES ? (outcome as DonationOutcome) : "",
  };
}

/** Signs up per day for the 14 days up to `now`, in Lagos time, oldest first. */
export function signUpsByDay(dates: Date[], now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
  const perDay = new Map<string, number>();
  for (let i = 13; i >= 0; i--) perDay.set(day.format(new Date(now.getTime() - i * 86400000)), 0);
  for (const date of dates) {
    const key = day.format(date);
    if (perDay.has(key)) perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  return [...perDay.entries()];
}

/** One place for the Volunteers page and its CSV, so both always agree. */
export function volunteerWhere({ healthOnly, q }: { healthOnly: boolean; q: string }): Prisma.VolunteerWhereInput {
  return {
    ...(healthOnly ? { isHealthProfessional: true } : {}),
    // By name, email, phone or reference, or by the station they prefer.
    ...(q ? { OR: [{ person: peopleWhere({ q }) }, { preferredTeam: { name: { contains: q, mode: "insensitive" as const } } }] } : {}),
  };
}
