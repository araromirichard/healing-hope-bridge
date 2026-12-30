"use server";

import type { OutreachStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { checked, frenchFields, int, optional, safeUrl, str, target } from "@/lib/form";
import { formatDate, formatDateShort, formatTime } from "@/lib/format";
import { parseLines, parseTitled, slugify } from "@/lib/lines";
import type { Locale } from "@/lib/i18n/fill";
import { templates } from "@/lib/mail/templates";
import { sendSms, sendEmail } from "@/lib/messaging";
import { TIME_ZONE } from "@/lib/site";
import { withSendLock } from "@/lib/send-lock";
import { smsProvider } from "@/lib/sms";

const STATUSES: OutreachStatus[] = ["DRAFT", "PUBLISHED", "COMPLETED"];

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function saveOutreach(form: FormData) {
  const admin = await requireAdmin("outreaches");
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

  const targetVisitors = target(form, "targetVisitors");
  const targetDonors = target(form, "targetDonors");
  if (targetVisitors === undefined || targetDonors === undefined) fail(back, "Enter each target as a whole number, or leave it empty.");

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
    targetVisitors,
    targetDonors,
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
  const admin = await requireAdmin("outreaches");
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
  const admin = await requireAdmin("outreaches");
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
  const admin = await requireAdmin("outreaches");
  const outreachId = str(form, "outreachId");
  const kind = str(form, "kind");
  const outreach = await db.outreach.findUnique({ where: { id: outreachId } });
  if (!outreach || (kind !== "reminder" && kind !== "thank-you")) redirect("/admin/outreaches");

  const participations = await db.participation.findMany({
    where: kind === "reminder" ? { outreachId, donorStatus: { not: "NO_SHOW" } } : { outreachId, OR: [{ checkedInAt: { not: null } }, { served: true }] },
    include: { person: true },
  });

  let emailed = 0;
  const ran = await withSendLock(`${kind}:${outreachId}`, async () => {
    for (const { person, donorNumber } of participations) {
      const locale: Locale = person.locale === "fr" ? "fr" : "en";
      const info = { title: outreach.title, date: formatDate(outreach.startsAt, locale), time: formatTime(outreach.startsAt, locale), venue: outreach.venueName, slug: outreach.slug };

      if (person.email) {
        const content = kind === "reminder" ? templates.reminder({ fullName: person.fullName, reference: person.reference, outreach: info, donorNumber }, locale) : templates.thankYou({ fullName: person.fullName, outreach: info }, locale);
        if ((await sendEmail({ to: person.email, template: kind === "reminder" ? "reminder" : "thankYou", content, personId: person.id })) === "sent") emailed++;
      } else {
        // No email address: recorded so the team can see who still needs a call or a text.
        const first = person.fullName.split(" ")[0];
        await sendSms({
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
  });
  if (!ran) fail(`/admin/outreaches/${outreachId}`, "Those messages are already being sent. Give it a minute, then refresh.");
  await audit(admin.id, `messages-${kind}`, "Outreach", outreachId, `${participations.length} people`);
  redirect(`/admin/outreaches/${outreachId}?sent=${participations.length}&emailed=${emailed}`);
}

/** "today" or "tomorrow" when the outreach falls on one of them in Lagos, otherwise null. */
function relativeDay(startsAt: Date, now = new Date()): "today" | "tomorrow" | null {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);
  if (day(startsAt) === day(now)) return "today";
  if (day(startsAt) === day(new Date(now.getTime() + 864e5))) return "tomorrow";
  return null;
}

/**
 * Thanks every blood donor for volunteering and reminds them of the drive,
 * with their ID, QR code and how to prepare. Donors marked as no-shows are left
 * out. Email and text are tracked apart over the last three days: pressing
 * again never repeats one, but someone emailed before SMS was connected
 * still gets the text.
 */
export async function sendDonorReminder(form: FormData) {
  const admin = await requireAdmin("outreaches");
  const outreachId = str(form, "outreachId");
  const outreach = await db.outreach.findUnique({ where: { id: outreachId } });
  if (!outreach) redirect("/admin/outreaches");
  const back = `/admin/outreaches/${outreachId}`;
  if (outreach.endsAt < new Date()) fail(back, "This outreach is over.");

  const donors = await db.participation.findMany({ where: { outreachId, isDonor: true, donorStatus: { not: "NO_SHOW" } }, include: { person: true } });
  let emailed = 0;
  let texted = 0;
  let failed = 0;
  let skipped = 0;
  let phoneOnly = 0;
  const ran = await withSendLock(`donor-reminder:${outreachId}`, async () => {
    const recent = await db.messageLog.findMany({
      where: { template: "donorReminder", status: { in: ["sent", "not-sent"] }, personId: { in: donors.map((d) => d.personId) }, createdAt: { gte: new Date(Date.now() - 3 * 864e5) } },
      select: { personId: true, channel: true, status: true },
    });
    const done = (test: (channel: string) => boolean) => new Set(recent.filter((r) => test(r.channel)).map((r) => r.personId));
    const emailedBefore = done((c) => c.startsWith("email:"));
    const textedBefore = done((c) => c.startsWith("sms:"));
    // Recorded only, because nothing was connected at the time.
    const loggedBefore = done((c) => c === "log");
    const day = relativeDay(outreach.startsAt);

    // Everyone is texted once SMS is connected; those with an email are also emailed.
    const texting = smsProvider() !== "none";
    for (const { person, donorNumber } of donors) {
      const wantEmail = Boolean(person.email) && !emailedBefore.has(person.id) && !loggedBefore.has(person.id);
      const wantText = texting ? !textedBefore.has(person.id) : !person.email && !loggedBefore.has(person.id);
      if (!wantEmail && !wantText) {
        skipped++;
        continue;
      }
      const locale: Locale = person.locale === "fr" ? "fr" : "en";
      const fr = (outreach.fr ?? {}) as { prepare?: string[] };
      const info = { title: outreach.title, date: formatDate(outreach.startsAt, locale), time: formatTime(outreach.startsAt, locale), venue: outreach.venueName, address: outreach.address, slug: outreach.slug };
      if (wantEmail && person.email) {
        const content = templates.donorReminder({ fullName: person.fullName, donorNumber, reference: person.reference, outreach: info, day, prepare: locale === "fr" && fr.prepare?.length ? fr.prepare : outreach.prepare }, locale);
        const status = await sendEmail({ to: person.email, template: "donorReminder", content, personId: person.id });
        if (status === "sent") emailed++;
        if (status === "failed") failed++;
      }
      if (wantText) {
        if (!texting) phoneOnly++;
        const short = formatDateShort(outreach.startsAt).replace(/ \d{4}$/, "");
        const status = await sendSms({
          personId: person.id,
          recipient: person.phone,
          template: "donorReminder",
          body: `Hello ${person.fullName.split(" ")[0]}, thank you for volunteering to give blood. ${info.title} is ${day ? `${day}, ` : ""}${short}, ${info.time} at ${info.venue}.${donorNumber ? ` Donor ID: ${donorNumber}.` : ""} Eat well and drink plenty of water before you come. See you!`,
        });
        if (status === "sent") texted++;
        if (status === "failed") failed++;
      }
    }
  });
  if (!ran) fail(back, "The reminder is already being sent. Give it a minute, then refresh.");
  await audit(admin.id, "messages-donor-reminder", "Outreach", outreachId, `${emailed} emailed · ${texted} texted · ${failed} failed · ${phoneOnly} phone only · ${skipped} already reminded`);
  redirect(`${back}?donorReminded=${emailed}&texted=${texted}&failed=${failed}&phoneOnly=${phoneOnly}&skipped=${skipped}`);
}

/**
 * Removes personal details for everyone whose only connection to the programme
 * is this outreach, once the retention period has passed. Counts are kept.
 */
export async function anonymiseOutreach(form: FormData) {
  const admin = await requireAdmin("owner");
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
