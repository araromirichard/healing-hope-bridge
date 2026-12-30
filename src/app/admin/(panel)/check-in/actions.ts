"use server";

import type { DonationStatus, DonorStatus, ScreeningStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { DONATION_LABELS, DONOR_STATUS_LABELS, SCREENING_LABELS } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordSignup } from "@/lib/signup";
import { fieldErrors, getInvolvedSchema } from "@/lib/validation";

export type WalkInState = { message?: string; success?: boolean; errors?: Record<string, string> };

/** Marks someone as arrived. */
export async function checkIn(form: FormData) {
  const admin = await requireAdmin("checkIn");
  const id = String(form.get("participationId") ?? "");
  const undo = form.get("undo") === "1";
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation) return;

  await db.participation.update({
    where: { id },
    data: {
      // Someone who also served or was seen as a patient was still there.
      checkedInAt: undo ? (participation.served || participation.isPatient ? participation.checkedInAt : null) : (participation.checkedInAt ?? new Date()),
      // Arriving makes a donor "attended", even one marked as a no-show by
      // mistake; undoing puts an attended donor back to "pledged".
      donorStatus: !participation.isDonor ? participation.donorStatus : undo ? (participation.donorStatus === "ATTENDED" ? "PLEDGED" : participation.donorStatus) : "ATTENDED",
      // Someone who has not arrived cannot have been screened or have donated.
      ...(undo ? NOT_STARTED : {}),
    },
  });
  await audit(admin.id, undo ? "check-in-undo" : "check-in", "Participation", id);
  revalidatePath("/admin/check-in");
}

/** What a donor's day goes back to when they turn out not to have arrived. */
const NOT_STARTED = { screeningStatus: "NOT_SCREENED", donationStatus: "NOT_STARTED", packageCollectedAt: null } as const;

/** Records whether a donor came. */
export async function setDonorStatus(form: FormData) {
  const admin = await requireAdmin("checkIn");
  const id = String(form.get("participationId") ?? "");
  const status = String(form.get("status") ?? "");
  if (!(status in DONOR_STATUS_LABELS)) return;
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation?.isDonor) return;

  // Arrived and no-show cannot both be true: a no-show has no arrival time,
  // and taking a no-show back leaves the donor expected, not arrived.
  const checkedInAt = status === "ATTENDED" ? (participation.checkedInAt ?? new Date()) : null;
  await db.participation.update({ where: { id }, data: { donorStatus: status as DonorStatus, checkedInAt, ...(status === "ATTENDED" ? {} : NOT_STARTED) } });
  await audit(admin.id, "donor-status", "Participation", id, status);
  revalidatePath("/admin/check-in");
}

/**
 * Records how far an arrived donor got, for the hospital's list: screening, donation and package collection.
 * A deferred donor did not donate; recording a donation means they passed screening.
 */
export async function setDonorDay(form: FormData) {
  const admin = await requireAdmin("checkIn");
  const id = String(form.get("participationId") ?? "");
  const step = String(form.get("step") ?? "");
  const value = String(form.get("value") ?? "");
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation?.isDonor || participation.donorStatus !== "ATTENDED") return;

  let data;
  if (step === "screening" && value in SCREENING_LABELS) {
    const screeningStatus = value as ScreeningStatus;
    data = { screeningStatus, ...(screeningStatus === "PASSED" ? {} : { donationStatus: "NOT_STARTED" as const }) };
  } else if (step === "donation" && value in DONATION_LABELS) {
    const donationStatus = value as DonationStatus;
    data = { donationStatus, ...(donationStatus === "NOT_STARTED" ? {} : { screeningStatus: "PASSED" as const }) };
  } else if (step === "package") {
    data = { packageCollectedAt: value === "1" ? (participation.packageCollectedAt ?? new Date()) : null };
  } else if (step === "first" && ["yes", "no", ""].includes(value)) {
    data = { firstTimeDonor: value === "" ? null : value === "yes" };
  } else return;

  await db.participation.update({ where: { id }, data });
  await audit(admin.id, "donor-day", "Participation", id, `${step}: ${value}`);
  revalidatePath("/admin/check-in");
}

/** Checks someone in as a volunteer. Says nothing about whether they came to donate. */
export async function setServed(form: FormData) {
  const admin = await requireAdmin("checkIn");
  const id = String(form.get("participationId") ?? "");
  const served = form.get("served") === "1";
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation?.isVolunteer) return;
  // Serving counts as arriving, except for a donor marked as a no-show: they
  // came to serve but not to donate, and a no-show has no arrival time.
  const donorNoShow = participation.isDonor && participation.donorStatus === "NO_SHOW";
  // Taking it back clears the arrival too, unless they were also there as a donor or patient.
  const thereOtherwise = participation.isPatient || (participation.isDonor && participation.donorStatus === "ATTENDED");
  const checkedInAt = served ? (donorNoShow ? participation.checkedInAt : (participation.checkedInAt ?? new Date())) : thereOtherwise ? participation.checkedInAt : null;
  await db.participation.update({ where: { id }, data: { served, checkedInAt } });
  await audit(admin.id, "volunteer-served", "Participation", id, String(served));
  revalidatePath("/admin/check-in");
}

/** Adds someone who arrived without signing up, and checks them in. */
export async function addWalkIn(_prev: WalkInState, form: FormData): Promise<WalkInState> {
  const admin = await requireAdmin("checkIn");
  const outreach = await db.outreach.findUnique({ where: { id: String(form.get("outreachId") ?? "") } });
  if (!outreach) return { message: "Choose an outreach first." };

  const intents = [form.get("donor") === "on" && "blood", form.get("volunteer") === "on" && "volunteer"].filter(Boolean);
  const parsed = getInvolvedSchema.safeParse({
    fullName: String(form.get("fullName") ?? ""),
    phone: String(form.get("phone") ?? ""),
    email: "",
    intents,
    bloodGroup: String(form.get("bloodGroup") ?? ""),
    firstTimeDonor: String(form.get("firstTimeDonor") ?? ""),
    age: "",
    sex: "",
    genotype: "",
    teamId: "",
    isHealthProfessional: false,
    profession: "",
    note: "",
    foodDetails: "",
    clothesDetails: "",
    cashAmount: "",
    // The desk volunteer confirms the person agreed, in person.
    consent: form.get("consent") === "on",
    futureContact: form.get("futureContact") === "on",
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.intents) errors.intents = "Tick donor, volunteer or both.";
    if (errors.consent) errors.consent = "Confirm that the person agreed to their details being kept.";
    return { errors, message: "Please check the highlighted fields." };
  }

  try {
    const person = await recordSignup(parsed.data, outreach, { walkIn: true });
    const participation = await db.participation.findUniqueOrThrow({ where: { personId_outreachId: { personId: person.id, outreachId: outreach.id } } });
    await db.participation.update({
      where: { id: participation.id },
      data: { checkedInAt: participation.checkedInAt ?? new Date(), donorStatus: participation.isDonor && participation.donorStatus === "PLEDGED" ? "ATTENDED" : participation.donorStatus },
    });
    await audit(admin.id, "walk-in", "Person", person.id);
    revalidatePath("/admin/check-in");
    return { success: true, message: `${person.fullName} added and checked in. Reference ${person.reference}.` };
  } catch (error) {
    console.error("Walk-in failed", error);
    return { message: "Could not save. Please try again." };
  }
}
