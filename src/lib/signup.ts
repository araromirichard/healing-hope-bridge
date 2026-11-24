import { Prisma } from "@prisma/client";
import { db } from "./db";
import { formatDate, formatTime } from "./format";
import type { Locale } from "./i18n/fill";
import { messagesFor } from "./i18n/server";
import { templates } from "./mail/templates";
import { alertTeam, logPhoneMessage, sendEmail } from "./messaging";
import { generateReference } from "./reference";
import type { GetInvolvedInput } from "./validation";

type SignupOutreach = { id: string; slug: string; title: string; startsAt: Date; venueName: string } | null;

/**
 * Records one "Get involved" submission. One person per phone number: a repeat
 * submission updates the same record and adds to what they already chose.
 * `walkIn` marks people added at the desk on the day.
 */
export async function recordSignup(input: GetInvolvedInput, outreach: SignupOutreach, options: { walkIn?: boolean; locale?: Locale } = {}) {
  const wants = (intent: GetInvolvedInput["intents"][number]) => input.intents.includes(intent);
  const now = new Date();

  const person = await db.$transaction(async (tx) => {
    const existing = await tx.person.findUnique({ where: { phone: input.phone } });
    const data = {
      fullName: input.fullName,
      email: input.email ?? existing?.email ?? null,
      bloodGroup: (wants("blood") ? input.bloodGroup : null) ?? existing?.bloodGroup ?? null,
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
      };
      if (current) await tx.participation.update({ where: { id: current.id }, data: participation });
      else await tx.participation.create({ data: { ...participation, personId: person.id, outreachId: outreach.id, isWalkIn: options.walkIn ?? false } });
    }

    // The volunteer profile belongs to the programme, with or without an outreach.
    if (wants("volunteer")) {
      const teamId = input.teamId && (await tx.volunteerTeam.findUnique({ where: { id: input.teamId } })) ? input.teamId : null;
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

    return person;
  });

  if (!options.walkIn) {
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
      const content = templates.signupConfirmation({ fullName: person.fullName, reference: person.reference, parts: input.intents.map((i) => labels[i]), outreach: info }, locale);
      await sendEmail({ to: person.email, template: "signupConfirmation", content, personId: person.id });
    } else {
      const when = info ? ` for ${info.title} on ${info.date} at ${info.time}, ${info.venue}` : "";
      await logPhoneMessage({
        personId: person.id,
        recipient: person.phone,
        template: "signupConfirmation",
        body: `Thank you, ${person.fullName.split(" ")[0]}. You are signed up with Healing & Hope Bridge${when}. Your reference is ${person.reference}.`,
      });
    }

    const english = messagesFor("en").form.intents;
    await alertTeam("teamSignupAlert", templates.teamSignupAlert({ fullName: person.fullName, personId: person.id, parts: input.intents.map((i) => english[i]), outreachTitle: outreach?.title ?? null }));
  }

  return person;
}

async function uniqueReference(tx: Prisma.TransactionClient): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = generateReference();
    if (!(await tx.person.findUnique({ where: { reference } }))) return reference;
  }
  throw new Error("Could not generate a unique reference");
}
