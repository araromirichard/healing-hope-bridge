"use server";

import type { AdminRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { ROLE_LABELS, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { str } from "@/lib/form";

const back = (message: string, ok = false): never => redirect(`/admin/users?${ok ? "saved" : "error"}=${encodeURIComponent(message)}`);

const passwordProblem = (password: string) => (password.length < 12 ? "Passwords need at least 12 characters." : password.length > 200 ? "That password is too long." : null);

export async function addUser(form: FormData) {
  const admin = await requireAdmin("OWNER");
  const name = str(form, "name", 120);
  const email = str(form, "email", 200).toLowerCase();
  const role = str(form, "role") as AdminRole;
  const password = String(form.get("password") ?? "");

  if (!name) back("Enter the person’s name.");
  if (!z.email().safeParse(email).success) back("Enter a valid email address.");
  if (!(role in ROLE_LABELS)) back("Choose a role.");
  const problem = passwordProblem(password);
  if (problem) back(problem);
  if (await db.adminUser.findUnique({ where: { email } })) back("Someone already has a login with that email.");

  const user = await db.adminUser.create({ data: { name, email, role, passwordHash: await bcrypt.hash(password, 12) } });
  await audit(admin.id, "user-added", "AdminUser", user.id, `${email} · ${role}`);
  back(`Login created for ${name}. Share the password with them privately and ask them to keep it safe.`, true);
}

export async function updateUser(form: FormData) {
  const admin = await requireAdmin("OWNER");
  const id = str(form, "id");
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user) back("That login no longer exists.");

  const role = str(form, "role") as AdminRole;
  const isActive = form.get("isActive") === "on";
  if (!(role in ROLE_LABELS)) back("Choose a role.");

  // There must always be at least one active Owner, and nobody can lock themselves out.
  const losingOwner = user!.role === "OWNER" && user!.isActive && (role !== "OWNER" || !isActive);
  if (losingOwner) {
    if (user!.id === admin.id) back("You cannot remove your own Owner access. Ask another Owner to do it.");
    const owners = await db.adminUser.count({ where: { role: "OWNER", isActive: true } });
    if (owners <= 1) back("There must be at least one active Owner.");
  }

  const password = String(form.get("password") ?? "");
  const data: { role: AdminRole; isActive: boolean; passwordHash?: string; sessionsValidFrom?: Date } = { role, isActive };
  if (password) {
    const problem = passwordProblem(password);
    if (problem) back(problem);
    data.passwordHash = await bcrypt.hash(password, 12);
    // Whoever was signed in with the old password is signed out. An Owner changing
    // their own keeps the session they are using.
    if (user!.id !== admin.id) data.sessionsValidFrom = new Date();
  }

  await db.adminUser.update({ where: { id }, data });
  await audit(admin.id, "user-updated", "AdminUser", id, `${role} · ${isActive ? "active" : "deactivated"}${password ? " · password reset" : ""}`);
  back(`Saved changes for ${user!.name}.`, true);
}
