"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { AREAS, type Area, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { str } from "@/lib/form";

const back = (message: string, ok = false): never => redirect(`/admin/roles?${ok ? "saved" : "error"}=${encodeURIComponent(message)}`);

/** The areas ticked on the form, in menu order. Anything else sent is ignored. */
const ticked = (form: FormData): Area[] => AREAS.filter((area) => form.getAll("access").includes(area));

/** Built-in names cannot be reused, so nobody mistakes a team role for one. */
const RESERVED = ["super admin", "owner", "medical lead", "overseer"];

function checkName(name: string) {
  if (!name) back("Give the role a name.");
  if (RESERVED.includes(name.toLowerCase())) back(`“${name}” is a built-in role. Choose another name.`);
}

export async function saveRole(form: FormData) {
  const admin = await requireAdmin("owner");
  const id = str(form, "id");
  const name = str(form, "name", 60);
  checkName(name);
  const access = ticked(form);

  try {
    if (id) {
      await db.teamRole.update({ where: { id }, data: { name, access } });
      await audit(admin.id, "role-updated", "TeamRole", id, `${name}: ${access.join(", ") || "nothing"}`);
    } else {
      const role = await db.teamRole.create({ data: { name, access } });
      await audit(admin.id, "role-added", "TeamRole", role.id, `${name}: ${access.join(", ") || "nothing"}`);
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") back(`There is already a role called ${name}.`);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") back("That role no longer exists.");
    throw error;
  }
  back(`Saved ${name}.`, true);
}

/** Removes a role nobody holds. Logins must be moved to another role first. */
export async function deleteRole(form: FormData) {
  const admin = await requireAdmin("owner");
  const role = await db.teamRole.findUnique({ where: { id: str(form, "id") }, include: { _count: { select: { users: true } } } });
  if (!role) back("That role no longer exists.");
  if (role!._count.users > 0) back(`${role!.name} still has ${role!._count.users} login${role!._count.users === 1 ? "" : "s"}. Give them another role under Team logins first.`);
  await db.teamRole.delete({ where: { id: role!.id } });
  await audit(admin.id, "role-removed", "TeamRole", role!.id, role!.name);
  back(`Removed ${role!.name}.`, true);
}
