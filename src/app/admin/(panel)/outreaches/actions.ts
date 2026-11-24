"use server";

import type { OutreachStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { checked, frenchFields, int, optional, safeUrl, str } from "@/lib/form";
import { formatDate, formatTime } from "@/lib/format";
import { parseLines, parseTitled, slugify } from "@/lib/lines";
import type { Locale } from "@/lib/i18n/fill";
import { templates } from "@/lib/mail/templates";
import { logPhoneMessage, sendEmail } from "@/lib/messaging";

const STATUSES: OutreachStatus[] = ["DRAFT", "PUBLISHED", "COMPLETED"];

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function saveOutreach(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const id = str(form, "id");
  const back = id ? `/admin/outreaches/${id}` : "/admin/outreaches/new";

  const title = str(form, "title", 120);
  const slug = slugify(str(form, "slug", 80) || title);
  const date = str(form, "date", 10);
  const start = str(form, "startTime", 5);
  const end = str(form, "endTime", 5);
  const status = str(form, "status") as OutreachStatus;

  if (!title) fail(back, "Give the outreach a title.");
  if (!slug) fail(back, "The web address can only use letters, numbers and dashes.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) fail(back, "Enter the date, start time and end time.");
  // Times are entered in Lagos time (UTC+1, no daylight saving).
  const startsAt = new Date(`${date}T${start}:00+01:00`);
  const endsAt = new Date(`${date}T${end}:00+01:00`);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) fail(back, "That date or time is not valid.");
  if (endsAt <= startsAt) fail(back, "The end time must be after the start time.");
  if (!STATUSES.includes(status)) fail(back, "Choose a status.");
  if (!str(form, "venueName") || !str(form, "address")) fail(back, "Enter the venue and its address.");
  if (!str(form, "description", 1000)) fail(back, "Add a short description.");

  const clash = await db.outreach.findUnique({ where: { slug } });
  if (clash && clash.id !== id) fail(back, "Another outreach already uses that web address.");

  const data = {
    title,
    slug,
    headline: optional(form, "headline", 120),
    tagline: optional(form, "tagline", 160),
    description: str(form, "description", 1000),
    startsAt,
    endsAt,
    venueName: str(form, "venueName", 160),
    address: str(form, "address", 300),
    mapUrl: safeUrl(optional(form, "mapUrl", 500)),
    flyerUrl: safeUrl(optional(form, "flyerUrl", 500)),
    partners: optional(form, "partners", 200),
    dropOffInfo: optional(form, "dropOffInfo", 400),
    status,
    reasons: parseTitled(str(form, "reasons", 4000)),
    steps: parseTitled(str(form, "steps", 4000)),
    faq: parseTitled(str(form, "faq", 8000)),
    eligibility: parseLines(str(form, "eligibility", 3000)),
    prepare: parseLines(str(form, "prepare", 3000)),
    fr: frenchFields(form, { text: ["title", "headline", "tagline", "description", "dropOffInfo"], lines: ["eligibility", "prepare"], titled: ["reasons", "steps", "faq"] }),
  };

  const saved = id ? await db.outreach.update({ where: { id }, data }) : await db.outreach.create({ data });
  await audit(admin.id, id ? "outreach-updated" : "outreach-created", "Outreach", saved.id, `${title} · ${status}`);
  revalidatePath("/", "layout");
  redirect(`/admin/outreaches/${saved.id}?saved=1`);
}

export async function saveService(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = str(form, "outreachId");
  const id = str(form, "id");
  const back = `/admin/outreaches/${outreachId}`;
  if (!(await db.outreach.findUnique({ where: { id: outreachId } }))) redirect("/admin/outreaches");
  if (!str(form, "name") || !str(form, "description", 500)) fail(back, "A service needs a name and a description.");

  const areaId = optional(form, "programmeAreaId");
  const data = {
    name: str(form, "name", 120),
    description: str(form, "description", 500),
    audience: optional(form, "audience", 120),
    provider: optional(form, "provider", 160),
    order: int(form, "order"),
    isVisible: checked(form, "isVisible"),
    fr: frenchFields(form, { text: ["name", "description", "audience"] }),
    programmeAreaId: areaId && (await db.programmeArea.findUnique({ where: { id: areaId } })) ? areaId : null,
  };
  if (id) await db.outreachService.updateMany({ where: { id, outreachId }, data });
  else await db.outreachService.create({ data: { ...data, outreachId } });
  await audit(admin.id, id ? "service-updated" : "service-added", "Outreach", outreachId, data.name);
  revalidatePath("/", "layout");
  redirect(`${back}?saved=1#services`);
}

export async function deleteService(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = str(form, "outreachId");
  await db.outreachService.deleteMany({ where: { id: str(form, "id"), outreachId } });
  await audit(admin.id, "service-removed", "Outreach", outreachId);
  revalidatePath("/", "layout");
  redirect(`/admin/outreaches/${outreachId}?saved=1#services`);
}

/**
 * Sends the day-before reminder or the after-the-event thank-you to everyone
 * signed up for an outreach. People with an email address are emailed (once a
 * mail provider is connected); everyone else is recorded in the message log.
 */
export async function sendOutreachMessages(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = str(form, "outreachId");
  const kind = str(form, "kind");
  const outreach = await db.outreach.findUnique({ where: { id: outreachId } });
  if (!outreach || (kind !== "reminder" && kind !== "thank-you")) redirect("/admin/outreaches");

  const participations = await db.participation.findMany({
    where: kind === "reminder" ? { outreachId, donorStatus: { not: "NO_SHOW" } } : { outreachId, OR: [{ checkedInAt: { not: null } }, { served: true }] },
    include: { person: true },
  });

  let emailed = 0;
  for (const { person, donorNumber } of participations) {
    const locale: Locale = person.locale === "fr" ? "fr" : "en";
    const info = { title: outreach.title, date: formatDate(outreach.startsAt, locale), time: formatTime(outreach.startsAt, locale), venue: outreach.venueName, slug: outreach.slug };

    if (person.email) {
      const content = kind === "reminder" ? templates.reminder({ fullName: person.fullName, reference: person.reference, outreach: info, donorNumber }, locale) : templates.thankYou({ fullName: person.fullName, outreach: info }, locale);
      if ((await sendEmail({ to: person.email, template: kind === "reminder" ? "reminder" : "thankYou", content, personId: person.id })) === "sent") emailed++;
    } else {
      // No email address: recorded so the team can see who still needs a call or a text.
      const first = person.fullName.split(" ")[0];
      await logPhoneMessage({
        personId: person.id,
        recipient: person.phone,
        template: kind,
        body:
          kind === "reminder"
            ? `Hello ${first}, a reminder: ${info.title} is on ${info.date} at ${info.time}, ${info.venue}. Your reference is ${person.reference}.${donorNumber ? ` Your blood donor registration number is ${donorNumber}.` : ""} See you there!`
            : `Thank you, ${first}, for being part of ${info.title}. What you gave made a real difference. Healing & Hope Bridge.`,
      });
    }
  }
  await audit(admin.id, `messages-${kind}`, "Outreach", outreachId, `${participations.length} people`);
  redirect(`/admin/outreaches/${outreachId}?sent=${participations.length}&emailed=${emailed}`);
}

/**
 * Removes personal details for everyone whose only connection to the programme
 * is this outreach, once the retention period has passed. Counts are kept.
 */
export async function anonymiseOutreach(form: FormData) {
  const admin = await requireAdmin("OWNER");
  const outreachId = str(form, "outreachId");
  const outreach = await db.outreach.findUnique({ where: { id: outreachId } });
  if (!outreach) redirect("/admin/outreaches");
  const back = `/admin/outreaches/${outreachId}`;
  if (str(form, "confirm") !== outreach.title) fail(back, "Type the outreach title exactly to confirm.");
  if (outreach.endsAt > new Date()) fail(back, "This outreach has not happened yet.");

  // People who are standing volunteers, asked for future contact, or took part elsewhere are kept.
  const people = await db.person.findMany({
    where: {
      participations: { some: { outreachId }, every: { outreachId } },
      futureContact: false,
      volunteer: null,
      NOT: { fullName: "Removed" },
    },
    select: { id: true },
  });
  for (const { id } of people) {
    await db.person.update({
      where: { id },
      data: { fullName: "Removed", phone: `removed-${id}`, email: null, bloodGroup: null },
    });
  }
  await db.messageLog.deleteMany({ where: { personId: { in: people.map((p) => p.id) } } });
  await audit(admin.id, "outreach-anonymised", "Outreach", outreachId, `${people.length} people`);
  redirect(`${back}?anonymised=${people.length}`);
}
