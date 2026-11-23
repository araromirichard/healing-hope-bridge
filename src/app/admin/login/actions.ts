"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { createSession, destroySession, getAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

export type LoginState = { message?: string; email?: string };

// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = "$2b$12$ASjAHWGSpGeRkFIpoiCZjeNfbFnqGkdPkCmRv.61v/2uP6DceSBG6";

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const ip = await clientIp();

  // Ten tries per address, and ten per account, every fifteen minutes.
  if (isRateLimited(`login-ip:${ip}`, 10, 15 * 60 * 1000) || isRateLimited(`login-email:${email}`, 10, 15 * 60 * 1000)) {
    return { message: "Too many attempts. Please wait fifteen minutes and try again.", email };
  }

  const admin = email ? await db.adminUser.findUnique({ where: { email } }) : null;
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !ok || !admin.isActive) {
    await audit(null, "login-failed", "AdminUser", admin?.id, email.slice(0, 120));
    return { message: "That email and password do not match.", email };
  }

  await createSession(admin.id);
  await db.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  await audit(admin.id, "login", "AdminUser", admin.id);
  redirect("/admin");
}

export async function logout() {
  const admin = await getAdmin();
  if (admin) await audit(admin.id, "logout", "AdminUser", admin.id);
  await destroySession();
  redirect("/admin/login");
}
