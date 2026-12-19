"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { uniqueReference } from "@/lib/signup";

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
