import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { audit } from "./audit";
import { db } from "./db";
import { templates } from "./mail/templates";
import { sendEmail } from "./messaging";
import { SITE_URL } from "./site";

export const RESET_MINUTES = 60;
export const MIN_PASSWORD_LENGTH = 12;

/** Only this hash is stored; the token itself exists only in the emailed link. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Emails a reset link to the login with this address, if there is one.
 * Says nothing either way, so it cannot be used to find out who has a login.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const admin = await db.adminUser.findUnique({ where: { email } });
  if (!admin?.isActive) return;

  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    // A new request replaces any earlier unused link.
    db.passwordReset.deleteMany({ where: { adminUserId: admin.id, usedAt: null } }),
    db.passwordReset.create({ data: { adminUserId: admin.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } }),
  ]);

  const content = templates.passwordReset({ name: admin.name, url: `${SITE_URL}/admin/reset/${token}`, minutes: RESET_MINUTES });
  await sendEmail({ to: admin.email, template: "passwordReset", content, secret: true });
  await audit(admin.id, "password-reset-requested", "AdminUser", admin.id);
}

/** The reset this token belongs to, if it is still usable. */
export async function findReset(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { adminUser: true } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date() || !reset.adminUser.isActive) return null;
  return reset;
}

/** Sets the new password, uses up the link and signs the person out everywhere. */
export async function completePasswordReset(token: string, password: string): Promise<boolean> {
  const reset = await findReset(token);
  if (!reset) return false;
  const now = new Date();
  await db.$transaction([
    db.adminUser.update({ where: { id: reset.adminUserId }, data: { passwordHash: await bcrypt.hash(password, 12), sessionsValidFrom: now } }),
    db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: now } }),
  ]);
  await audit(reset.adminUserId, "password-reset", "AdminUser", reset.adminUserId);
  return true;
}
