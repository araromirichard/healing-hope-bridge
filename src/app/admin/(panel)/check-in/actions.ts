"use server";

import type { DonorStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { DONOR_STATUS_LABELS } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordSignup } from "@/lib/signup";
import { fieldErrors, getInvolvedSchema } from "@/lib/validation";

export type WalkInState = { message?: string; success?: boolean; errors?: Record<string, string> };

/** Marks someone as arrived. */
export async function checkIn(form: FormData) {
  const admin = await requireAdmin("DESK");
  const id = String(form.get("participationId") ?? "");
  const undo = form.get("undo") === "1";
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation) return;

  await db.participation.update({
    where: { id },
    data: {
      checkedInAt: undo ? null : (participation.checkedInAt ?? new Date()),
      // Arriving moves a pledged donor to "attended"; undoing puts them back.
      donorStatus: participation.isDonor && participation.donorStatus === (undo ? "ATTENDED" : "PLEDGED") ? (undo ? "PLEDGED" : "ATTENDED") : participation.donorStatus,
    },
  });
  await audit(admin.id, undo ? "check-in-undo" : "check-in", "Participation", id);
  revalidatePath("/admin/check-in");
}

/** Records how a donor's visit ended: donated, deferred by the medical team, or did not come. */
export async function setDonorStatus(form: FormData) {
  const admin = await requireAdmin("DESK");
  const id = String(form.get("participationId") ?? "");
  const status = String(form.get("status") ?? "");
  if (!(status in DONOR_STATUS_LABELS)) return;
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation?.isDonor) return;

  const arrived = status === "ATTENDED" || status === "DONATED" || status === "DEFERRED";
  await db.participation.update({
    where: { id },
    data: { donorStatus: status as DonorStatus, checkedInAt: arrived ? (participation.checkedInAt ?? new Date()) : participation.checkedInAt },
  });
  await audit(admin.id, "donor-status", "Participation", id, status);
  revalidatePath("/admin/check-in");
}

export async function setServed(form: FormData) {
  const admin = await requireAdmin("DESK");
  const id = String(form.get("participationId") ?? "");
  const served = form.get("served") === "1";
  const participation = await db.participation.findUnique({ where: { id } });
  if (!participation?.isVolunteer) return;
  await db.participation.update({ where: { id }, data: { served, checkedInAt: served ? (participation.checkedInAt ?? new Date()) : participation.checkedInAt } });
  await audit(admin.id, "volunteer-served", "Participation", id, String(served));
  revalidatePath("/admin/check-in");
}

/** Adds someone who arrived without signing up, and checks them in. */
export async function addWalkIn(_prev: WalkInState, form: FormData): Promise<WalkInState> {
  const admin = await requireAdmin("DESK");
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
