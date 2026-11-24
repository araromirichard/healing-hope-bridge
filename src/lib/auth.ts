import type { AdminRole, AdminUser } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

const COOKIE = "hhb_session";
const MAX_AGE_SECONDS = 8 * 60 * 60; // one working day

const RANK: Record<AdminRole, number> = { DESK: 1, COORDINATOR: 2, OWNER: 3 };

export const ROLE_LABELS: Record<AdminRole, string> = { DESK: "Desk", COORDINATOR: "Coordinator", OWNER: "Owner" };

export const hasRole = (admin: { role: AdminRole }, min: AdminRole) => RANK[admin.role] >= RANK[min];

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode(value);
}

export async function createSession(adminId: string) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(adminId).setIssuedAt().setExpirationTime(`${MAX_AGE_SECONDS}s`).sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/**
 * The signed-in admin, or null. The user is re-read from the database on every
 * request, so deactivating someone or changing their role takes effect at once.
 */
export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const admin = await db.adminUser.findUnique({ where: { id: payload.sub } });
    if (!admin?.isActive) return null;
    // Sessions from before a password change are no longer good. Compared in
    // whole seconds, as that is how precisely a session records its start.
    if (admin.sessionsValidFrom && (payload.iat ?? 0) < Math.floor(admin.sessionsValidFrom.getTime() / 1000)) return null;
    return admin;
  } catch {
    return null;
  }
});

/**
 * Guards a dashboard page or server action. Call it at the top of every one:
 * the layout check alone does not protect actions or route handlers.
 */
export async function requireAdmin(min: AdminRole = "DESK"): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (!hasRole(admin, min)) redirect("/admin?denied=1");
  return admin;
}
