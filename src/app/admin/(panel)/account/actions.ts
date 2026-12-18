"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { createSession, homeFor, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isRateLimited } from "@/lib/rate-limit";

const back = (message: string, ok = false): never => redirect(`/admin/account?${ok ? "saved" : "error"}=${encodeURIComponent(message)}`);

/** Lets anyone signed in change their own password. Their other sessions are signed out. */
export async function changePassword(form: FormData) {
  const admin = await requireAdmin();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (isRateLimited(`change-password:${admin.id}`, 10, 15 * 60 * 1000)) back("Too many attempts. Please wait fifteen minutes and try again.");
  if (admin.tempPasswordExpiresAt && admin.tempPasswordExpiresAt <= new Date()) back("Your temporary password has expired. Ask the super admin to send you a new one.");
  if (!(await bcrypt.compare(current, admin.passwordHash))) back(admin.tempPasswordExpiresAt ? "That is not the temporary password you were sent." : "Your current password is not right.");
  if (next.length < 12) back("Your new password needs at least 12 characters.");
  if (next.length > 200) back("That password is too long.");
  if (next !== confirm) back("The two new passwords do not match.");
  if (next === current) back("Choose a password different from the one you have now.");

  await db.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await bcrypt.hash(next, 12), sessionsValidFrom: new Date(), tempPasswordExpiresAt: null } });
  // Sessions from before now stop working, so start a fresh one for this browser.
  await createSession(admin.id);
  await audit(admin.id, "password-changed", "AdminUser", admin.id);
  // Someone who has just replaced their temporary password goes on to the dashboard (or the closed page).
  if (admin.tempPasswordExpiresAt) redirect(`${homeFor(admin)}?welcome=1`);
  back("Your password has been changed.", true);
}
