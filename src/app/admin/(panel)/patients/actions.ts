"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordPatient } from "@/lib/patients";
import { fieldErrors, patientSchema } from "@/lib/validation";

export type PatientState = { message?: string; success?: boolean; errors?: Record<string, string> };

/** Registers someone who came for counselling or medical treatment, and checks them in. */
export async function registerPatient(_prev: PatientState, form: FormData): Promise<PatientState> {
  const admin = await requireAdmin("patients");
  const outreach = await db.outreach.findUnique({ where: { id: String(form.get("outreachId") ?? "") } });
  if (!outreach) return { message: "Choose an outreach first." };

  const parsed = patientSchema.safeParse({
    firstName: String(form.get("firstName") ?? ""),
    middleName: String(form.get("middleName") ?? ""),
    lastName: String(form.get("lastName") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    address: String(form.get("address") ?? ""),
    sex: String(form.get("sex") ?? ""),
    ageRange: String(form.get("ageRange") ?? ""),
    services: form.getAll("services").map(String),
    // The team member confirms the person agreed, in person.
    consent: form.get("consent") === "on",
    futureContact: form.get("futureContact") === "on",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };

  try {
    const { person, returning } = await recordPatient(parsed.data, outreach.id);
    await audit(admin.id, "patient-registered", "Person", person.id, parsed.data.services.join(", "));
    revalidatePath("/admin/patients");
    return { success: true, message: `${person.fullName} registered${returning ? " (already on record, details updated)" : ""}. Reference ${person.reference}.` };
  } catch (error) {
    console.error("Patient registration failed", error);
    return { message: "Could not save. Please try again." };
  }
}
