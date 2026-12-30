"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ICON_NAMES } from "@/components/Icon";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { checked, frenchFields, int, str } from "@/lib/form";
import { slugify } from "@/lib/lines";

const done = (hash: string, error?: string): never => {
  revalidatePath("/", "layout");
  redirect(`/admin/programme?${error ? `error=${encodeURIComponent(error)}` : "saved=1"}#${hash}`);
};

export async function saveArea(form: FormData) {
  const admin = await requireAdmin("programme");
  const id = str(form, "id");
  const name = str(form, "name", 80);
  const description = str(form, "description", 300);
  if (!name || !description) done("areas", "An area needs a name and a description.");
  const icon = ICON_NAMES.includes(str(form, "icon")) ? str(form, "icon") : "plus";
  const data = { name, description, icon, order: int(form, "order"), fr: frenchFields(form, { text: ["name", "description"] }) };

  if (id) {
    await db.programmeArea.update({ where: { id }, data });
  } else {
    const slug = slugify(name);
    if (!slug || (await db.programmeArea.findUnique({ where: { slug } }))) done("areas", "There is already an area with that name.");
    await db.programmeArea.create({ data: { ...data, slug } });
  }
  await audit(admin.id, id ? "area-updated" : "area-added", "ProgrammeArea", id || null, name);
  done("areas");
}

export async function deleteArea(form: FormData) {
  const admin = await requireAdmin("programme");
  const id = str(form, "id");
  await db.programmeArea.deleteMany({ where: { id } });
  await audit(admin.id, "area-removed", "ProgrammeArea", id);
  done("areas");
}

export async function saveTeam(form: FormData) {
  const admin = await requireAdmin("programme");
  const id = str(form, "id");
  const name = str(form, "name", 80);
  const description = str(form, "description", 300);
  if (!name || !description) done("teams", "A team needs a name and a description.");
  const clash = await db.volunteerTeam.findUnique({ where: { name } });
  if (clash && clash.id !== id) done("teams", "There is already a team with that name.");
  const data = { name, description, order: int(form, "order"), isPublic: checked(form, "isPublic"), fr: frenchFields(form, { text: ["name", "description"] }) };
  if (id) await db.volunteerTeam.update({ where: { id }, data });
  else await db.volunteerTeam.create({ data });
  await audit(admin.id, id ? "team-updated" : "team-added", "VolunteerTeam", id || null, name);
  done("teams");
}

export async function deleteTeam(form: FormData) {
  const admin = await requireAdmin("programme");
  const id = str(form, "id");
  await db.volunteerTeam.deleteMany({ where: { id } });
  await audit(admin.id, "team-removed", "VolunteerTeam", id);
  done("teams");
}
