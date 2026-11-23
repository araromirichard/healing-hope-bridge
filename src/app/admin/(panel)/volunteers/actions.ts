"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

/** Assigns a volunteer to a team for one outreach. */
export async function assignTeam(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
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
  const admin = await requireAdmin("COORDINATOR");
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
