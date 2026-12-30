"use server";

import type { AdminRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { pageFrom } from "@/components/admin/Pager";
import { audit } from "@/lib/audit";
import { ROLE_LABELS, requireAdmin, roleName } from "@/lib/auth";
import { db } from "@/lib/db";
import { str } from "@/lib/form";
import { formatDateTime } from "@/lib/format";
import { templates } from "@/lib/mail/templates";
import { sendEmail } from "@/lib/messaging";
import { SITE_URL } from "@/lib/site";
import { isBuiltIn } from "@/lib/team-access";

/** What a form in the pop-up shows when something needs correcting. When it works, the page is reloaded without the pop-up. */
export type LoginState = { error?: string };

/** Back to the table, on the page it was on, with a message above it. */
function back(message: string, ok = false, form?: FormData): never {
  const page = pageFrom(form ? str(form, "page") : undefined);
  redirect(`/admin/users?${page > 1 ? `page=${page}&` : ""}${ok ? "saved" : "error"}=${encodeURIComponent(message)}`);
}

/**
 * Reads the role picker: "OWNER", "MEDICAL_LEAD", "OVERSEER", or "team:<id>" for a team role.
 * Returns null when it names nothing that exists.
 */
async function readRole(form: FormData): Promise<{ role: AdminRole; teamRoleId: string | null; label: string } | null> {
  const value = str(form, "role");
  if (value === "OWNER" || value === "MEDICAL_LEAD" || value === "OVERSEER") return { role: value, teamRoleId: null, label: ROLE_LABELS[value] };
  if (!value.startsWith("team:")) return null;
  const teamRole = await db.teamRole.findUnique({ where: { id: value.slice(5) } });
  return teamRole ? { role: "DESK", teamRoleId: teamRole.id, label: teamRole.name } : null;
}

/** There is only ever one Medical lead. Returns a message when `role` would make a second. */
async function secondMedicalLead(role: AdminRole, userId?: string) {
  if (role !== "MEDICAL_LEAD") return null;
  const lead = await db.adminUser.findFirst({ where: { role: "MEDICAL_LEAD", NOT: userId ? { id: userId } : undefined } });
  return lead ? `${lead.name} is already the Medical lead. There can only be one: change their role first.` : null;
}

const passwordProblem = (password: string) => (password.length < 12 ? "Passwords need at least 12 characters." : password.length > 200 ? "That password is too long." : null);

/** A temporary password that is easy to read out and type: three groups of four, no look-alike characters. */
function temporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8)].map((g) => g.join("")).join("-");
}

const TEMP_HOURS = 24;

/** Gives a login a fresh temporary password for 24 hours and emails it. Returns what happened to the email. */
async function sendTemporaryPassword(user: { id: string; name: string; email: string; role: string }, roleLabel: string) {
  const password = temporaryPassword();
  const expires = new Date(Date.now() + TEMP_HOURS * 3600e3);
  await db.adminUser.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12), tempPasswordExpiresAt: expires, sessionsValidFrom: new Date() } });
  const content = templates.teamLogin({ name: user.name, email: user.email, password, role: roleLabel, anyTime: isBuiltIn(user.role), expires: formatDateTime(expires), loginUrl: `${SITE_URL}/admin/login`, accountUrl: `${SITE_URL}/admin/account` });
  // Once email is connected the password is not kept in the message log.
  return sendEmail({ to: user.email, template: "teamLogin", content, secret: true });
}

const emailOutcome = (status: string, email: string) =>
  status === "sent"
    ? `A welcome email with their sign-in details went to ${email}. The temporary password works for ${TEMP_HOURS} hours.`
    : status === "failed"
      ? "The welcome email could not be sent. Try “Send new temporary password” once email is working."
      : "No mail provider is connected, so the email is only in the activity log.";

/** Creates a login from an email and a role, and emails a welcome with a temporary password. */
export async function inviteUser(_state: LoginState, form: FormData): Promise<LoginState> {
  const admin = await requireAdmin("owner");
  const email = str(form, "email", 200).toLowerCase();
  const chosen = await readRole(form);
  if (!z.email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (!chosen) return { error: "Choose a role." };
  const { role, teamRoleId, label } = chosen;
  // Without a name, use the part of the email before the @, tidied: "funmi.eko" → "Funmi Eko".
  const name = str(form, "name", 120) || email.split("@")[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  if (await db.adminUser.findUnique({ where: { email } })) return { error: "Someone already has a login with that email." };
  const clash = await secondMedicalLead(role);
  if (clash) return { error: clash };

  // A random password nobody knows until the temporary one is sent below.
  const user = await db.adminUser.create({ data: { name, email, role, teamRoleId, passwordHash: await bcrypt.hash(crypto.randomUUID(), 12) } });
  await audit(admin.id, "user-added", "AdminUser", user.id, `${email} · ${label}`);
  const status = await sendTemporaryPassword(user, label);
  back(`Login created for ${name}. ${emailOutcome(status, email)}`, status !== "failed");
}

/** For someone whose temporary password expired or got lost. Signs them out everywhere. */
export async function resendTemporaryPassword(_state: LoginState, form: FormData): Promise<LoginState> {
  const admin = await requireAdmin("owner");
  const user = await db.adminUser.findUnique({ where: { id: str(form, "id") }, include: { teamRole: true } });
  if (!user) return { error: "That login no longer exists." };
  if (user.id === admin.id) return { error: "Change your own password under My account." };
  const status = await sendTemporaryPassword(user, roleName(user));
  await audit(admin.id, "temporary-password-sent", "AdminUser", user.id, status);
  back(`New temporary password for ${user.name}. ${emailOutcome(status, user.email)}`, status !== "failed", form);
}

/** "2026-12-19T18:00" typed in Lagos time → a Date, or null. */
function lagosDateTime(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+01:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Lets one login use the dashboard outside outreach-day hours until a set time, or ends that. */
export async function extendAccess(_state: LoginState, form: FormData): Promise<LoginState> {
  const admin = await requireAdmin("owner");
  const user = await db.adminUser.findUnique({ where: { id: str(form, "id") } });
  if (!user) return { error: "That login no longer exists." };
  const end = form.get("end") === "1";
  const until = end ? null : lagosDateTime(str(form, "until", 16));
  if (!end && (!until || until <= new Date())) return { error: "Choose a date and time in the future to extend access until." };
  await db.adminUser.update({ where: { id: user.id }, data: { accessExtendedUntil: until } });
  await audit(admin.id, "access-extended", "AdminUser", user.id, until ? until.toISOString() : "ended");
  back(until ? `${user.name} can use the dashboard until ${formatDateTime(until)}.` : `${user.name} is back to outreach-day hours only.`, true, form);
}

/** The same, for every active login except super admins. */
export async function extendEveryone(form: FormData) {
  const admin = await requireAdmin("owner");
  const end = form.get("end") === "1";
  const until = end ? null : lagosDateTime(str(form, "until", 16));
  if (!end && (!until || until <= new Date())) back("Choose a date and time in the future to extend access until.");
  const { count } = await db.adminUser.updateMany({ where: { role: { notIn: ["OWNER", "MEDICAL_LEAD", "OVERSEER"] }, isActive: true }, data: { accessExtendedUntil: until } });
  await audit(admin.id, "access-extended", "AdminUser", null, `everyone (${count}) · ${until ? until.toISOString() : "ended"}`);
  back(until ? `All ${count} team logins can use the dashboard until ${formatDateTime(until)}.` : `All ${count} team logins are back to outreach-day hours only.`, true);
}

export async function updateUser(_state: LoginState, form: FormData): Promise<LoginState> {
  const admin = await requireAdmin("owner");
  const id = str(form, "id");
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user) return { error: "That login no longer exists." };

  const chosen = await readRole(form);
  const isActive = form.get("isActive") === "on";
  // Super admins and the Medical lead can always sign in; for team logins it is a choice.
  const anyTime = form.get("anyTime") === "on";
  const name = str(form, "name", 120) || user.name;
  const email = str(form, "email", 200).toLowerCase() || user.email;
  if (!chosen) return { error: "Choose a role." };
  const { role, teamRoleId, label } = chosen;
  if (!z.email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (email !== user.email && (await db.adminUser.findUnique({ where: { email } }))) return { error: "Someone already has a login with that email." };
  const clash = await secondMedicalLead(role, id);
  if (clash) return { error: clash };

  // There must always be at least one active Owner, and nobody can lock themselves out.
  const losingOwner = user.role === "OWNER" && user.isActive && (role !== "OWNER" || !isActive);
  if (losingOwner) {
    if (user.id === admin.id) return { error: "You cannot remove your own Owner access. Ask another Owner to do it." };
    const owners = await db.adminUser.count({ where: { role: "OWNER", isActive: true } });
    if (owners <= 1) return { error: "There must be at least one active Owner." };
  }

  const password = String(form.get("password") ?? "");
  const data: { role: AdminRole; teamRoleId: string | null; isActive: boolean; anyTime: boolean; name: string; email: string; passwordHash?: string; sessionsValidFrom?: Date } = {
    role,
    teamRoleId,
    isActive,
    anyTime: !isBuiltIn(role) && anyTime,
    name,
    email,
  };
  if (password) {
    const problem = passwordProblem(password);
    if (problem) return { error: problem };
    data.passwordHash = await bcrypt.hash(password, 12);
    // Whoever was signed in with the old password is signed out. An Owner changing
    // their own keeps the session they are using.
    if (user.id !== admin.id) data.sessionsValidFrom = new Date();
  }

  await db.adminUser.update({ where: { id }, data });
  await audit(admin.id, "user-updated", "AdminUser", id, `${label} · ${isActive ? "active" : "deactivated"}${data.anyTime ? " · any time" : ""}${name !== user.name ? ` · name ${user.name} → ${name}` : ""}${email !== user.email ? ` · email ${user.email} → ${email}` : ""}${password ? " · password reset" : ""}`);
  back(`Saved changes for ${name}.`, true, form);
}
