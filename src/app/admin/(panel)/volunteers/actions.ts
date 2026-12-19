"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatTime } from "@/lib/format";
import type { Locale } from "@/lib/i18n/fill";
import { templates } from "@/lib/mail/templates";
import { sendEmail, sendSms } from "@/lib/messaging";
import { uniqueReference } from "@/lib/signup";
import { withSendLock } from "@/lib/send-lock";
import { smsProvider } from "@/lib/sms";

/** Assigns a volunteer to a team for one outreach. */
export async function assignTeam(form: FormData) {
  const admin = await requireAdmin("volunteers");
  const id = String(form.get("participationId") ?? "");
  const teamId = String(form.get("teamId") ?? "") || null;
  if (teamId && !(await db.volunteerTeam.findUnique({ where: { id: teamId } }))) return;
  if (!(await db.participation.findUnique({ where: { id } }))) return;
  await db.participation.update({ where: { id }, data: { assignedTeamId: teamId } });
  await audit(admin.id, "assign-team", "Participation", id, teamId ?? "none");
  revalidatePath("/admin/volunteers");
}

/**
 * Adds a standing volunteer to an outreach. Only people who agreed to be
 * contacted about future outreaches can be added this way.
 */
export async function addToOutreach(form: FormData) {
  const admin = await requireAdmin("volunteers");
  const personId = String(form.get("personId") ?? "");
  const outreachId = String(form.get("outreachId") ?? "");
  const person = await db.person.findUnique({ where: { id: personId }, include: { volunteer: true } });
  if (!person?.volunteer || !person.futureContact) return;
  if (!(await db.outreach.findUnique({ where: { id: outreachId } }))) return;

  await db.participation.upsert({
    where: { personId_outreachId: { personId, outreachId } },
    update: { isVolunteer: true },
    create: { personId, outreachId, isVolunteer: true, assignedTeamId: person.volunteer.preferredTeamId },
  });
  await audit(admin.id, "add-volunteer-to-outreach", "Person", personId, outreachId);
  revalidatePath("/admin/volunteers");
}

/**
 * Registers a volunteer the team already knows, with only a name, an email and
 * the station they serve at (Counselling, Media…). No login is made. Someone
 * already on record with that email keeps their record. Optionally adds them
 * to the outreach being viewed, at that station.
 */
export async function addVolunteer(form: FormData) {
  const admin = await requireAdmin("volunteers");
  const outreachId = String(form.get("outreachId") ?? "");
  const back = (params: Record<string, string>) => redirect(`/admin/volunteers?${new URLSearchParams({ ...(outreachId ? { outreach: outreachId } : {}), ...params })}#add`);

  const fullName = String(form.get("fullName") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const teamId = String(form.get("teamId") ?? "");
  if (fullName.length < 2) back({ error: "Enter their name." });
  if (!z.email().safeParse(email).success) back({ error: "Enter a valid email address." });
  const team = await db.volunteerTeam.findUnique({ where: { id: teamId } });
  if (!team) back({ error: "Choose the station they are under." });
  if (form.get("consent") !== "on") back({ error: "Confirm that they agreed to their details being kept." });

  const outreach = outreachId && form.get("serving") === "on" ? await db.outreach.findUnique({ where: { id: outreachId } }) : null;

  const person = await db.$transaction(async (tx) => {
    const existing = await tx.person.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    // They agreed to be on the standing team, which means hearing about future outreaches.
    const saved = existing
      ? await tx.person.update({ where: { id: existing.id }, data: { futureContact: true, consentAt: new Date() } })
      : await tx.person.create({ data: { fullName, email, consentAt: new Date(), futureContact: true, reference: await uniqueReference(tx) } });
    await tx.volunteer.upsert({ where: { personId: saved.id }, update: { preferredTeamId: team!.id }, create: { personId: saved.id, preferredTeamId: team!.id } });
    if (outreach) {
      await tx.participation.upsert({
        where: { personId_outreachId: { personId: saved.id, outreachId: outreach.id } },
        update: { isVolunteer: true, assignedTeamId: team!.id },
        create: { personId: saved.id, outreachId: outreach.id, isVolunteer: true, assignedTeamId: team!.id },
      });
    }
    return { ...saved, existed: Boolean(existing) };
  });

  await audit(admin.id, "volunteer-added", "Person", person.id, `${team!.name}${outreach ? ` · ${outreach.title}` : ""}`);
  revalidatePath("/admin/volunteers");
  back({ added: `${person.fullName}${person.existed ? " (already on record)" : ""} added to ${team!.name}${outreach ? ` for ${outreach.title}` : ""}.` });
}

/**
 * Thanks every volunteer in an outreach, by email and by text (once SMS is
 * connected), naming the station they served at. Email and text are tracked
 * apart: pressing again never repeats one, and anyone added later still gets
 * theirs.
 */
export async function thankVolunteers(form: FormData) {
  const admin = await requireAdmin("volunteers");
  const outreachId = String(form.get("outreachId") ?? "");
  const outreach = await db.outreach.findUnique({ where: { id: outreachId } });
  const back = (params: Record<string, string>) => redirect(`/admin/volunteers?${new URLSearchParams({ outreach: outreachId, ...params })}#thanks`);
  if (!outreach) redirect("/admin/volunteers");

  const volunteers = await db.participation.findMany({
    where: { outreachId, isVolunteer: true },
    include: { person: { include: { volunteer: { include: { preferredTeam: true } } } }, assignedTeam: true },
  });
  const texting = smsProvider() !== "none";

  let emailed = 0;
  let texted = 0;
  let failed = 0;
  let skipped = 0;
  const ran = await withSendLock(`volunteer-thanks:${outreachId}`, async () => {
    // Read inside the lock, so a send that has just finished is seen.
    const before = await db.messageLog.findMany({
      where: { template: "volunteerThankYou", status: { in: ["sent", "not-sent"] }, personId: { in: volunteers.map((v) => v.personId) } },
      select: { personId: true, channel: true },
    });
    const done = (test: (channel: string) => boolean) => new Set(before.filter((m) => test(m.channel)).map((m) => m.personId));
    const emailedBefore = done((c) => c.startsWith("email:"));
    const textedBefore = done((c) => c.startsWith("sms:"));
    const loggedBefore = done((c) => c === "log");
    for (const v of volunteers) {
      const { person } = v;
      const wantEmail = Boolean(person.email) && !emailedBefore.has(person.id) && !loggedBefore.has(person.id);
      const wantText = Boolean(person.phone) && (texting ? !textedBefore.has(person.id) : !person.email && !loggedBefore.has(person.id));
      if (!wantEmail && !wantText) {
        skipped++;
        continue;
      }
      const locale: Locale = person.locale === "fr" ? "fr" : "en";
      const station = v.assignedTeam?.name ?? person.volunteer?.preferredTeam?.name ?? null;
      const info = { title: outreach!.title, date: formatDate(outreach!.startsAt, locale), time: formatTime(outreach!.startsAt, locale), venue: outreach!.venueName, slug: outreach!.slug };
      if (wantEmail && person.email) {
        const status = await sendEmail({ to: person.email, template: "volunteerThankYou", content: templates.volunteerThankYou({ fullName: person.fullName, station, outreach: info }, locale), personId: person.id });
        if (status === "sent") emailed++;
        if (status === "failed") failed++;
      }
      if (wantText) {
        const status = await sendSms({
          personId: person.id,
          recipient: person.phone,
          template: "volunteerThankYou",
          // Kept to one text (160 characters) so it costs as little as possible.
          body: `Thank you, ${person.fullName.split(" ")[0]}, for volunteering at ${info.title}${station ? ` (${station})` : ""}. Your time and care made a real difference. - Healing & Hope Bridge`.slice(0, 160),
        });
        if (status === "sent") texted++;
        if (status === "failed") failed++;
      }
    }
  });
  if (!ran) back({ thankError: "The thank-you is already being sent. Give it a minute, then refresh." });
  await audit(admin.id, "messages-volunteer-thanks", "Outreach", outreachId, `${emailed} emailed · ${texted} texted · ${failed} failed · ${skipped} already thanked`);
  revalidatePath("/admin/volunteers");
  back({ thanked: `${emailed} emailed · ${texted} texted${failed ? ` · ${failed} failed` : ""}${skipped ? ` · ${skipped} already thanked, skipped` : ""}` });
}
