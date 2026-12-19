import type { DonationStatus, DonorStatus, Participation, Prisma, ScreeningStatus } from "@prisma/client";

/** What the duplicate check needs to know about each person. */
export type Candidate = { id: string; fullName: string; phone: string | null; email: string | null };

export type Confidence = "likely" | "check";
export type DuplicatePair = { a: string; b: string; confidence: Confidence; reasons: string[] };

/** Name words, lower case, accents and punctuation dropped. */
export const nameWords = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);

const sameWords = (x: string[], y: string[]) => x.length > 0 && x.length === y.length && [...x].sort().join(" ") === [...y].sort().join(" ");
/** Every word of the shorter name (at least two words) is in the longer one, e.g. "Ada Obi" and "Ada Ngozi Obi". */
const contained = (x: string[], y: string[]) => {
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 2 && short.length < long.length && short.every((w) => long.includes(w));
};
/** Phone numbers one digit apart, likely a typing slip. */
const phonesNear = (p: string | null, q: string | null) => {
  if (!p || !q || p.length !== q.length || p === q) return false;
  let diff = 0;
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) diff++;
  return diff === 1;
};
const emailKey = (e: string | null) => e?.trim().toLowerCase() || null;

/**
 * Pairs of records that may be the same person: the same email, the same name
 * (in any order), one name inside the other, or phone numbers a digit apart.
 * "likely" when two signs agree; "check" when there is one.
 * Phone numbers themselves cannot repeat: each is kept on one record only.
 */
export function findDuplicatePairs(people: Candidate[], keptApart: { personAId: string; personBId: string }[] = []): DuplicatePair[] {
  const skip = new Set(keptApart.map((d) => `${d.personAId}|${d.personBId}`));
  const words = new Map(people.map((p) => [p.id, nameWords(p.fullName)]));
  const pairs: DuplicatePair[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const [a, b] = [people[i], people[j]].sort((x, y) => (x.id < y.id ? -1 : 1));
      if (skip.has(`${a.id}|${b.id}`)) continue;
      const wa = words.get(a.id)!;
      const wb = words.get(b.id)!;
      const reasons: string[] = [];
      const email = emailKey(a.email) !== null && emailKey(a.email) === emailKey(b.email);
      const name = sameWords(wa, wb);
      const partName = !name && contained(wa, wb);
      const phone = phonesNear(a.phone, b.phone);
      if (email) reasons.push("Same email");
      if (name) reasons.push("Same name");
      if (partName) reasons.push("One name contains the other");
      if (phone) reasons.push("Phone numbers one digit apart");
      // A near phone on its own, or with no name in common, is not enough.
      if (reasons.length === 0 || (phone && reasons.length === 1)) continue;
      const nameSign = name || partName;
      const confidence: Confidence = (email && nameSign) || (nameSign && phone) ? "likely" : "check";
      pairs.push({ a: a.id, b: b.id, confidence, reasons });
    }
  }
  return pairs.sort((x, y) => (x.confidence === y.confidence ? 0 : x.confidence === "likely" ? -1 : 1));
}

const DONOR_RANK: Record<DonorStatus, number> = { PLEDGED: 0, NO_SHOW: 1, ATTENDED: 2 };
const SCREENING_RANK: Record<ScreeningStatus, number> = { NOT_SCREENED: 0, PASSED: 1, DEFERRED: 2 };
const DONATION_RANK: Record<DonationStatus, number> = { NOT_STARTED: 0, NOT_COMPLETED: 1, DONATED: 2 };
const earliest = (x: Date | null, y: Date | null) => (x && y ? (x < y ? x : y) : (x ?? y));
const furthest = <T extends string>(rank: Record<T, number>, x: T, y: T) => (rank[y] > rank[x] ? y : x);

/**
 * One outreach's sign-ups from two records of the same person, as one: every
 * part they took, the furthest the day got, the earliest dates. The kept
 * record's donor number wins; the other's is given back only if it had none.
 */
export function combineParticipations(keep: Participation, other: Participation): Prisma.ParticipationUpdateInput {
  return {
    isDonor: keep.isDonor || other.isDonor,
    isVolunteer: keep.isVolunteer || other.isVolunteer,
    isPatient: keep.isPatient || other.isPatient,
    patientServices: [...new Set([...keep.patientServices, ...other.patientServices])],
    donorNumber: keep.donorNumber ?? other.donorNumber,
    firstTimeDonor: keep.firstTimeDonor ?? other.firstTimeDonor,
    donorStatus: furthest(DONOR_RANK, keep.donorStatus, other.donorStatus),
    screeningStatus: furthest(SCREENING_RANK, keep.screeningStatus, other.screeningStatus),
    donationStatus: furthest(DONATION_RANK, keep.donationStatus, other.donationStatus),
    packageCollectedAt: earliest(keep.packageCollectedAt, other.packageCollectedAt),
    registeredAt: earliest(keep.registeredAt, other.registeredAt),
    sheetEmailStatus: keep.sheetEmailStatus ?? other.sheetEmailStatus,
    checkedInAt: earliest(keep.checkedInAt, other.checkedInAt),
    isWalkIn: keep.isWalkIn && other.isWalkIn,
    assignedTeam: keep.assignedTeamId || other.assignedTeamId ? { connect: { id: (keep.assignedTeamId ?? other.assignedTeamId)! } } : undefined,
    served: keep.served || other.served,
  };
}

type Tx = Prisma.TransactionClient;

/**
 * Folds `otherId` into `keepId` and deletes it. The kept record's details stay;
 * gaps in them are filled from the other. Sign-ups, gifts, messages and
 * volunteering all move across. Returns what was lost, if anything (a second
 * donor number for the same outreach).
 */
export async function mergePeople(tx: Tx, keepId: string, otherId: string) {
  const [keep, other] = await Promise.all([
    tx.person.findUniqueOrThrow({ where: { id: keepId }, include: { participations: true, volunteer: true } }),
    tx.person.findUniqueOrThrow({ where: { id: otherId }, include: { participations: true, volunteer: true } }),
  ]);
  const lost: string[] = [];

  // Sign-ups: move them, or combine with the kept record's for the same outreach.
  for (const part of other.participations) {
    const mine = keep.participations.find((p) => p.outreachId === part.outreachId);
    if (!mine) {
      await tx.participation.update({ where: { id: part.id }, data: { personId: keepId } });
      continue;
    }
    if (mine.donorNumber && part.donorNumber) lost.push(`donor number ${part.donorNumber}`);
    // Donor numbers are unique, so the other's is freed before it can be reused.
    await tx.participation.delete({ where: { id: part.id } });
    await tx.participation.update({ where: { id: mine.id }, data: combineParticipations(mine, part) });
  }

  if (other.volunteer) {
    if (!keep.volunteer) await tx.volunteer.update({ where: { id: other.volunteer.id }, data: { personId: keepId } });
    else
      await tx.volunteer.update({
        where: { id: keep.volunteer.id },
        data: {
          preferredTeamId: keep.volunteer.preferredTeamId ?? other.volunteer.preferredTeamId,
          isHealthProfessional: keep.volunteer.isHealthProfessional || other.volunteer.isHealthProfessional,
          profession: keep.volunteer.profession ?? other.volunteer.profession,
          note: [keep.volunteer.note, other.volunteer.note].filter(Boolean).join(" · ") || null,
        },
      });
  }
  await tx.gift.updateMany({ where: { personId: otherId }, data: { personId: keepId } });
  await tx.messageLog.updateMany({ where: { personId: otherId }, data: { personId: keepId } });

  // The kept record's details win; its gaps are filled from the other.
  const fill = <K extends "email" | "address" | "bloodGroup" | "age" | "sex" | "genotype" | "ageRange" | "firstName" | "middleName" | "lastName">(k: K) => keep[k] ?? other[k];
  const phone = keep.phone ?? other.phone;
  // Phone numbers are unique, so the other record goes before its phone is taken over.
  await tx.person.delete({ where: { id: otherId } });
  await tx.person.update({
    where: { id: keepId },
    data: {
      phone,
      email: fill("email"),
      address: fill("address"),
      bloodGroup: fill("bloodGroup"),
      age: fill("age"),
      sex: fill("sex"),
      genotype: fill("genotype"),
      ageRange: fill("ageRange"),
      ...(keep.firstName ? {} : { firstName: other.firstName, middleName: other.middleName, lastName: other.lastName }),
      futureContact: keep.futureContact || other.futureContact,
      consentAt: keep.consentAt < other.consentAt ? keep.consentAt : other.consentAt,
    },
  });
  return { lost, otherEmail: other.email && other.email.toLowerCase() !== (keep.email ?? "").toLowerCase() ? other.email : null };
}
