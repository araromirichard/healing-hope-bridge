import { Prisma } from "@prisma/client";
import { db } from "./db";
import { formatDate, formatTime } from "./format";
import type { Locale } from "./i18n/fill";
import { messagesFor } from "./i18n/server";
import { templates } from "./mail/templates";
import { alertTeam, sendSms, sendEmail } from "./messaging";
import { generateReference } from "./reference";
import { DONOR_NUMBER_PREFIX, FIRST_SITE_DONOR_SEQUENCE, TIME_ZONE } from "./site";
import type { GetInvolvedInput } from "./validation";

type SignupOutreach = { id: string; slug: string; title: string; startsAt: Date; venueName: string } | null;

/**
 * Records one "Get involved" submission. One person per phone number: a repeat
 * submission updates the same record and adds to what they already chose.
 * `walkIn` marks people added at the desk on the day. `silent` records the
 * sign-up without emailing anyone, for answers imported from elsewhere.
 * `donorNumber` is a registration ID the person was already given elsewhere
 * (the church's earlier form): it is kept, and replaces one the site gave.
 * `registeredAt` and `sheetEmailStatus` come from the church's Google Sheet, for the hospital's list.
 */
export async function recordSignup(
  input: GetInvolvedInput,
  outreach: SignupOutreach,
  options: { walkIn?: boolean; locale?: Locale; silent?: boolean; teamAlert?: boolean; donorNumber?: string; registeredAt?: Date; sheetEmailStatus?: string } = {},
) {
  const wants = (intent: GetInvolvedInput["intents"][number]) => input.intents.includes(intent);
  const now = new Date();

  const save = () => db.$transaction(async (tx) => {
    let donorNumber: string | null = null;
    const existing = await tx.person.findUnique({ where: { phone: input.phone } });
    const data = {
      fullName: input.fullName,
      email: input.email ?? existing?.email ?? null,
      bloodGroup: (wants("blood") ? input.bloodGroup : null) ?? existing?.bloodGroup ?? null,
      age: input.age ?? existing?.age ?? null,
      sex: input.sex ?? existing?.sex ?? null,
      genotype: input.genotype ?? existing?.genotype ?? null,
      consentAt: now,
      futureContact: input.futureContact || existing?.futureContact || false,
      // Walk-ins are entered by the desk, so they keep whatever language is on record.
      ...(options.locale ? { locale: options.locale } : {}),
    };
    const person = existing
      ? await tx.person.update({ where: { id: existing.id }, data })
      : await tx.person.create({ data: { ...data, phone: input.phone, reference: await uniqueReference(tx) } });

    // Blood pledges and volunteer check-in belong to a specific outreach.
    if (outreach && (wants("blood") || wants("volunteer"))) {
      const current = await tx.participation.findUnique({ where: { personId_outreachId: { personId: person.id, outreachId: outreach.id } } });
      const participation = {
        isDonor: wants("blood") || current?.isDonor || false,
        isVolunteer: wants("volunteer") || current?.isVolunteer || false,
        firstTimeDonor: wants("blood") ? input.firstTimeDonor : (current?.firstTimeDonor ?? null),
        ...(options.registeredAt ? { registeredAt: options.registeredAt } : {}),
        ...(options.sheetEmailStatus ? { sheetEmailStatus: options.sheetEmailStatus } : {}),
      };
      // A donor keeps the registration number they were first given.
      donorNumber = !participation.isDonor ? null : (options.donorNumber ?? current?.donorNumber ?? (await nextDonorNumber(tx, outreach.startsAt)));
      if (current) await tx.participation.update({ where: { id: current.id }, data: { ...participation, donorNumber } });
      else await tx.participation.create({ data: { ...participation, donorNumber, personId: person.id, outreachId: outreach.id, isWalkIn: options.walkIn ?? false } });
    }

    // The volunteer profile belongs to the programme, with or without an outreach.
    if (wants("volunteer")) {
      const teamId = input.teamId && (await tx.volunteerTeam.findFirst({ where: { id: input.teamId, isPublic: true } })) ? input.teamId : null;
      const profile = {
        preferredTeamId: teamId,
        isHealthProfessional: input.isHealthProfessional,
        profession: input.isHealthProfessional ? input.profession : null,
        note: input.note,
      };
      await tx.volunteer.upsert({ where: { personId: person.id }, update: profile, create: { ...profile, personId: person.id } });
    }

    const gifts = [
      wants("food") && { category: "FOOD" as const, description: input.foodDetails, amount: null },
      wants("clothes") && { category: "CLOTHES" as const, description: input.clothesDetails, amount: null },
      wants("cash") && { category: "CASH" as const, description: null, amount: input.cashAmount },
    ].filter((g) => g !== false);
    for (const gift of gifts) {
      // A repeat pledge of the same kind replaces the open one rather than doubling it.
      const open = await tx.gift.findFirst({
        where: { personId: person.id, outreachId: outreach?.id ?? null, category: gift.category, status: "PLEDGED" },
      });
      if (open) await tx.gift.update({ where: { id: open.id }, data: { description: gift.description, amount: gift.amount } });
      else await tx.gift.create({ data: { ...gift, personId: person.id, outreachId: outreach?.id ?? null } });
    }

    return { ...person, donorNumber };
  });

  // Two people signing up at the same moment can be offered the same donor
  // number; the second save is refused by the database, so try it again.
  let person: Awaited<ReturnType<typeof save>> | undefined;
  for (let attempt = 0; !person; attempt++) {
    try {
      person = await save();
    } catch (error) {
      const clash = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && String(error.meta?.target).includes("donorNumber");
      if (!clash || attempt >= 4) throw error;
    }
  }

  if (!options.walkIn && !options.silent) {
    const locale: Locale = options.locale ?? "en";
    const labels = messagesFor(locale).form.intents;
    const info = outreach && {
      title: outreach.title,
      date: formatDate(outreach.startsAt, locale),
      time: formatTime(outreach.startsAt, locale),
      venue: outreach.venueName,
      slug: outreach.slug,
    };

    if (person.email) {
      const content = templates.signupConfirmation({ fullName: person.fullName, reference: person.reference, parts: input.intents.map((i) => labels[i]), outreach: info, donorNumber: person.donorNumber }, locale);
      await sendEmail({ to: person.email, template: "signupConfirmation", content, personId: person.id });
    } else {
      const when = info ? ` for ${info.title} on ${info.date} at ${info.time}, ${info.venue}` : "";
      await sendSms({
        personId: person.id,
        recipient: person.phone,
        template: "signupConfirmation",
        body: `Thank you, ${person.fullName.split(" ")[0]}. You are signed up with Healing & Hope Bridge${when}. Your reference is ${person.reference}.${person.donorNumber ? ` Your donor registration ID is ${person.donorNumber}: present it at the verification desk on the day.` : ""}`,
      });
    }

    const english = messagesFor("en").form.intents;
    if (options.teamAlert !== false)
      await alertTeam("teamSignupAlert", templates.teamSignupAlert({ fullName: person.fullName, personId: person.id, parts: input.intents.map((i) => english[i]), outreachTitle: outreach?.title ?? null }));
  }

  return person;
}

/** The next free ID for the outreach's year: CGMI-BD-2026-1001, CGMI-BD-2026-1002, and so on. */
async function nextDonorNumber(tx: Prisma.TransactionClient, outreachDate: Date): Promise<string> {
  const prefix = `${DONOR_NUMBER_PREFIX}-${new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, year: "numeric" }).format(outreachDate)}-`;
  const first = `${prefix}${FIRST_SITE_DONOR_SEQUENCE}`;
  // IDs below the first one came from the earlier form and are left alone.
  const last = await tx.participation.findFirst({ where: { donorNumber: { startsWith: prefix, gte: first } }, orderBy: { donorNumber: "desc" }, select: { donorNumber: true } });
  const next = last?.donorNumber ? Number(last.donorNumber.slice(prefix.length)) + 1 : FIRST_SITE_DONOR_SEQUENCE;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

export async function uniqueReference(tx: Prisma.TransactionClient): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = generateReference();
    if (!(await tx.person.findUnique({ where: { reference } }))) return reference;
  }
  throw new Error("Could not generate a unique reference");
}
