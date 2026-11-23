"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getNextOutreach } from "@/lib/outreach";
import { formRateLimited } from "@/lib/rate-limit";
import { recordSignup } from "@/lib/signup";
import { type FieldErrors, enquirySchema, fieldErrors, getInvolvedSchema, subscribeSchema } from "@/lib/validation";

export type FormState = {
  errors?: FieldErrors;
  message?: string;
  success?: boolean;
  /** What the visitor typed, so the form can be shown again without losing it. */
  values?: Record<string, string | string[]>;
};

const TOO_MANY = "Too many attempts from this connection. Please wait a few minutes and try again.";
const GENERIC = "Something went wrong and your details were not saved. Please try again.";

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

function echo(form: FormData): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$") || key === "website") continue;
    const all = form.getAll(key).map(String);
    values[key] = key === "intents" ? all : (all[0] ?? "");
  }
  return values;
}

export async function submitGetInvolved(_prev: FormState, form: FormData): Promise<FormState> {
  const values = echo(form);
  // "website" is a hidden field people never see; only bots fill it in.
  if (text(form, "website")) return { message: GENERIC, values };
  if (await formRateLimited("get-involved")) return { message: TOO_MANY, values };

  const parsed = getInvolvedSchema.safeParse({
    fullName: text(form, "fullName"),
    phone: text(form, "phone"),
    email: text(form, "email"),
    intents: form.getAll("intents").map(String),
    bloodGroup: text(form, "bloodGroup"),
    firstTimeDonor: text(form, "firstTimeDonor"),
    teamId: text(form, "teamId"),
    isHealthProfessional: form.get("isHealthProfessional") === "on",
    profession: text(form, "profession"),
    note: text(form, "note"),
    foodDetails: text(form, "foodDetails"),
    clothesDetails: text(form, "clothesDetails"),
    cashAmount: text(form, "cashAmount"),
    consent: form.get("consent") === "on",
    futureContact: form.get("futureContact") === "on",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields.", values };

  // The outreach is decided on the server, never taken from the form.
  const outreach = await getNextOutreach();
  if (parsed.data.intents.includes("blood") && !outreach) {
    return {
      errors: { intents: "There is no blood donation drive open for pledges right now. You can still volunteer or give, and we will let you know about the next one." },
      values,
    };
  }

  let reference: string;
  try {
    reference = (await recordSignup(parsed.data, outreach)).reference;
  } catch (error) {
    console.error("Sign-up failed", error);
    return { message: GENERIC, values };
  }
  redirect(`/thanks/${reference}`);
}

export async function submitEnquiry(_prev: FormState, form: FormData): Promise<FormState> {
  const values = echo(form);
  if (text(form, "website")) return { message: GENERIC, values };
  if (await formRateLimited("enquiry", 5)) return { message: TOO_MANY, values };

  const parsed = enquirySchema.safeParse({
    kind: text(form, "kind"),
    name: text(form, "name"),
    organisation: text(form, "organisation"),
    phone: text(form, "phone"),
    email: text(form, "email"),
    supportType: text(form, "supportType"),
    message: text(form, "message"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields.", values };

  try {
    await db.enquiry.create({ data: parsed.data });
  } catch (error) {
    console.error("Enquiry failed", error);
    return { message: GENERIC, values };
  }
  return { success: true, message: "Thank you. Your message has reached the team and someone will reply to you." };
}

export async function submitSubscribe(_prev: FormState, form: FormData): Promise<FormState> {
  const values = echo(form);
  if (text(form, "website")) return { message: GENERIC, values };
  if (await formRateLimited("subscribe", 5)) return { message: TOO_MANY, values };

  const parsed = subscribeSchema.safeParse({ contact: text(form, "contact"), consent: form.get("consent") === "on" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  try {
    await db.subscriber.upsert({
      where: { contact: parsed.data.contact },
      update: { unsubscribedAt: null, consentAt: new Date() },
      create: { contact: parsed.data.contact },
    });
  } catch (error) {
    console.error("Subscribe failed", error);
    return { message: GENERIC, values };
  }
  // Same answer whether or not they were already on the list.
  return { success: true, message: "Thank you. We will let you know when the next outreach is announced." };
}
