import { z } from "zod";
import { normalisePhone } from "./phone";

export const INTENTS = ["blood", "volunteer", "food", "clothes", "cash"] as const;
export type Intent = (typeof INTENTS)[number];

export const INTENT_LABELS: Record<Intent, string> = {
  blood: "Donate blood",
  volunteer: "Volunteer",
  food: "Give food items",
  clothes: "Give clothes",
  cash: "Give cash",
};

export const BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;
export const GENOTYPES = ["AA", "AS", "SS", "AC", "SC"] as const;
export const SEXES = ["MALE", "FEMALE", "UNDISCLOSED"] as const;
export type Sex = (typeof SEXES)[number];
export const SEX_LABELS: Record<Sex, string> = { MALE: "Male", FEMALE: "Female", UNDISCLOSED: "Prefer not to say" };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters.`)
    .transform((v) => v || null);

const phone = z
  .string()
  .trim()
  .min(1, "Please enter your phone number.")
  .transform((value, ctx) => {
    const normalised = normalisePhone(value);
    if (!normalised) {
      ctx.addIssue({ code: "custom", message: "Please enter a valid Nigerian phone number, for example 0803 123 4567." });
      return z.NEVER;
    }
    return normalised;
  });

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email address.")
  .transform((v) => v || null);

/**
 * What a sign-up may contain. The desk's walk-in form and the Google Form
 * import use this as it is; the public form adds its own requirements below.
 */
export const getInvolvedSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120, "That name is too long."),
  phone,
  email: optionalEmail,
  intents: z.array(z.enum(INTENTS)).min(1, "Please choose at least one way to take part."),
  bloodGroup: z
    .string()
    .transform((v) => v || null)
    .refine((v) => v === null || (BLOOD_GROUPS as readonly string[]).includes(v), "Please pick a blood group from the list."),
  firstTimeDonor: z.enum(["yes", "no", ""]).transform((v) => (v === "" ? null : v === "yes")),
  age: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const age = Number(value);
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        ctx.addIssue({ code: "custom", message: "Please enter your age in years, numbers only." });
        return z.NEVER;
      }
      return age;
    }),
  sex: z
    .string()
    .transform((v) => v || null)
    .refine((v) => v === null || (SEXES as readonly string[]).includes(v), "Please choose an option from the list.")
    .transform((v) => v as Sex | null),
  genotype: z
    .string()
    .transform((v) => v || null)
    .refine((v) => v === null || (GENOTYPES as readonly string[]).includes(v), "Please pick a genotype from the list."),
  teamId: optionalText(40),
  isHealthProfessional: z.boolean(),
  profession: optionalText(120),
  note: optionalText(500),
  foodDetails: optionalText(500),
  clothesDetails: optionalText(500),
  cashAmount: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const amount = Number(value.replace(/[,\s₦]/g, ""));
      if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000) {
        ctx.addIssue({ code: "custom", message: "Please enter the amount in naira, numbers only." });
        return z.NEVER;
      }
      return amount;
    }),
  consent: z.literal(true, "Please tick the box so we can keep your details."),
  futureContact: z.boolean(),
});

export type GetInvolvedInput = z.infer<typeof getInvolvedSchema>;

/** Age bands for patients, where the desk asks a range rather than an exact age. */
export const AGE_RANGES = ["0-12", "13-19", "20-30", "31-40", "41-50", "51+"] as const;
export type AgeRange = (typeof AGE_RANGES)[number];
/** Offered until December 2026. Still on record for people registered before then. */
export const OLD_AGE_RANGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;
export const AGE_RANGE_LABELS: Record<AgeRange | (typeof OLD_AGE_RANGES)[number], string> = {
  "0-12": "12 or under",
  "13-19": "13 to 19",
  "20-30": "20 to 30",
  "31-40": "31 to 40",
  "41-50": "41 to 50",
  "51+": "Over 50",
  "13-17": "13 to 17",
  "18-24": "18 to 24",
  "25-34": "25 to 34",
  "35-44": "35 to 44",
  "45-54": "45 to 54",
  "55-64": "55 to 64",
  "65+": "65 or over",
};

/** What a patient can come to an outreach for. */
export const PATIENT_SERVICES = ["COUNSELLING", "MEDICAL"] as const;
export type PatientService = (typeof PATIENT_SERVICES)[number];
export const PATIENT_SERVICE_LABELS: Record<PatientService, string> = { COUNSELLING: "Counselling", MEDICAL: "Medical treatment" };

const namePart = (label: string) => z.string().trim().min(1, `Enter the ${label}.`).max(60, "That name is too long.");

/** A patient registered by the team at an outreach, for counselling or medical treatment. */
export const patientSchema = z.object({
  firstName: namePart("first name"),
  middleName: optionalText(60),
  lastName: namePart("last name"),
  email: optionalEmail,
  phone,
  address: optionalText(300),
  sex: z.enum(SEXES, "Choose an option. Prefer not to say is fine."),
  ageRange: z.enum(AGE_RANGES, "Choose an age range."),
  services: z.array(z.enum(PATIENT_SERVICES)).min(1, "Tick counselling, medical treatment or both."),
  consent: z.literal(true, "Confirm that the person agreed to their details being kept."),
  futureContact: z.boolean(),
});

export type PatientInput = z.infer<typeof patientSchema>;

/** "Ada", null, "Obi" → "Ada Obi". */
export const joinName = (first: string, middle: string | null, last: string) => [first, middle, last].filter(Boolean).join(" ");

export const enquirySchema = z
  .object({
    kind: z.enum(["PARTNER", "CONTACT"]),
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    organisation: optionalText(160),
    phone: z
      .string()
      .trim()
      .transform((value, ctx) => {
        if (value === "") return null;
        const normalised = normalisePhone(value);
        if (!normalised) {
          ctx.addIssue({ code: "custom", message: "Please enter a valid Nigerian phone number." });
          return z.NEVER;
        }
        return normalised;
      }),
    email: optionalEmail,
    supportType: optionalText(120),
    message: z.string().trim().min(10, "Please tell us a little more.").max(2000, "Please keep your message under 2000 characters."),
  })
  .refine((v) => v.phone || v.email, { path: ["phone"], message: "Please give a phone number or an email so we can reply." });

/** "Tell me about the next outreach": a phone number or an email address. */
export const subscribeSchema = z.object({
  contact: z
    .string()
    .trim()
    .min(1, "Please enter a phone number or an email address.")
    .transform((value, ctx) => {
      if (value.includes("@")) {
        if (z.email().safeParse(value).success) return value.toLowerCase();
        ctx.addIssue({ code: "custom", message: "Please enter a valid email address." });
        return z.NEVER;
      }
      const normalised = normalisePhone(value);
      if (!normalised) {
        ctx.addIssue({ code: "custom", message: "Please enter a valid phone number or email address." });
        return z.NEVER;
      }
      return normalised;
    }),
  consent: z.literal(true, "Please tick the box so we can contact you."),
});

export type FieldErrors = Record<string, string>;

/** First message per field, keyed by field name. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * The public form: everyone answers the sex question, and blood donors give an
 * email. These are checked alongside the rest, so a visitor sees everything
 * that needs fixing at once.
 */
export function parsePublicSignup(raw: Record<string, unknown>): { data: GetInvolvedInput } | { errors: FieldErrors } {
  const parsed = getInvolvedSchema.safeParse(raw);
  const errors: FieldErrors = parsed.success ? {} : fieldErrors(parsed.error);

  const blank = (value: unknown) => String(value ?? "").trim() === "";
  if (blank(raw.sex)) errors.sex ??= "Please choose an option. You can pick Prefer not to say.";
  if (Array.isArray(raw.intents) && raw.intents.includes("blood") && blank(raw.email)) {
    errors.email ??= "Please enter your email address so we can send your donor confirmation.";
  }

  return parsed.success && Object.keys(errors).length === 0 ? { data: parsed.data } : { errors };
}
