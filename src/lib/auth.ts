import type { AdminRole, Prisma } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { dashboardOpen, isBuiltIn } from "./team-access";

const COOKIE = "hhb_session";
const MAX_AGE_SECONDS = 8 * 60 * 60; // one working day

/** Dashboard areas a team role can be given, in the order they appear in the menu. */
export const AREAS = ["dashboard", "patients", "people", "volunteers", "gifts", "outreaches", "results", "media", "programme", "enquiries"] as const;
export type Area = (typeof AREAS)[number];

export const AREA_LABELS: Record<Area, string> = {
  dashboard: "Dashboard: the day’s figures and charts, without personal details",
  patients: "Patients: register people who come for counselling or medical treatment",
  people: "People: everyone on record, CSV export, hospital donor list, imports (includes the dashboard)",
  volunteers: "Volunteers: teams and assignments",
  gifts: "Gifts: food, clothes and cash pledges",
  outreaches: "Outreaches: create and edit, send reminders and thank-yous",
  results: "Results: impact figures and photos",
  media: "Media: the file library",
  programme: "Programme: areas and volunteer teams shown on the site",
  enquiries: "Enquiries: partner and contact messages",
};

/**
 * What a login can reach: the areas above, plus two that only built-in roles have:
 * - "checkIn": check in blood donors, record their day, add walk-ins (Medical lead and super admin).
 * - "owner": settings, team logins, roles, the activity log and removing personal data.
 */
export type Access = Area | "checkIn" | "owner";

type WithRole = { role: AdminRole; teamRole?: { access: string[] } | null };

const isArea = (value: string): value is Area => (AREAS as readonly string[]).includes(value);

/** What a login can open and change. An overseer changes nothing; see `canView`. */
export function accessOf(admin: WithRole): Access[] {
  if (admin.role === "OVERSEER") return [];
  if (admin.role === "OWNER") return [...AREAS, "checkIn", "owner"];
  if (admin.role === "MEDICAL_LEAD") return ["patients", "checkIn"];
  // Admins without a team role (from before roles existed) register patients only.
  if (!admin.teamRole) return ["patients"];
  const areas = admin.teamRole.access.filter(isArea);
  // People access has always included the dashboard.
  return areas.includes("people") && !areas.includes("dashboard") ? ["dashboard", ...areas] : areas;
}

export const can = (admin: WithRole, access: Access) => accessOf(admin).includes(access);

/** What a login can open. The same as what it can change, except that an overseer opens everything. */
export const canView = (admin: WithRole, access: Access) => admin.role === "OVERSEER" || can(admin, access);

export const ROLE_LABELS: Record<AdminRole, string> = { OWNER: "Super admin", MEDICAL_LEAD: "Medical lead", OVERSEER: "Overseer", COORDINATOR: "Admin", DESK: "Admin" };

/** The name shown for a login's role: the built-in role, or their team role. */
export const roleName = (admin: WithRole & { teamRole?: { name?: string; access: string[] } | null }) =>
  isBuiltIn(admin.role) ? ROLE_LABELS[admin.role] : (admin.teamRole?.name ?? "Admin");

/** Every dashboard page in menu order, with what it needs. */
export const PAGES: { href: string; label: string; access: Access }[] = [
  { href: "/admin", label: "Dashboard", access: "dashboard" },
  { href: "/admin/check-in", label: "Check-in", access: "checkIn" },
  { href: "/admin/patients", label: "Patients", access: "patients" },
  { href: "/admin/people", label: "People", access: "people" },
  { href: "/admin/volunteers", label: "Volunteers", access: "volunteers" },
  { href: "/admin/gifts", label: "Gifts", access: "gifts" },
  { href: "/admin/outreaches", label: "Outreaches", access: "outreaches" },
  { href: "/admin/impact", label: "Results", access: "results" },
  { href: "/admin/media", label: "Media", access: "media" },
  { href: "/admin/programme", label: "Programme", access: "programme" },
  { href: "/admin/enquiries", label: "Enquiries", access: "enquiries" },
  { href: "/admin/settings", label: "Settings", access: "owner" },
  { href: "/admin/users", label: "Team logins", access: "owner" },
  { href: "/admin/roles", label: "Roles", access: "owner" },
  { href: "/admin/duplicates", label: "Duplicates", access: "owner" },
  { href: "/admin/audit", label: "Activity log", access: "owner" },
];

/** Where a login lands after signing in, or when sent away from a page it cannot open. */
export const homeFor = (admin: WithRole) => PAGES.find((page) => canView(admin, page.access))?.href ?? "/admin/account";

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
export type SignedInAdmin = Prisma.AdminUserGetPayload<{ include: { teamRole: true } }>;

export const getAdmin = cache(async (): Promise<SignedInAdmin | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const admin = await db.adminUser.findUnique({ where: { id: payload.sub }, include: { teamRole: true } });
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
 * Guards a server action, or a page that is only for making changes. Call it at
 * the top of every one: the layout check alone does not protect actions or
 * route handlers. An overseer is always turned away.
 */
export const requireAdmin = (access?: Access) => guard(can, access);

/** Guards a page or download that changes nothing. Never use it in a server action: it lets overseers in. */
export const requireViewer = (access: Access) => guard(canView, access);

async function guard(allows: typeof can, access?: Access): Promise<SignedInAdmin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (access) {
    // Someone still on a temporary password chooses their own first.
    if (admin.tempPasswordExpiresAt) redirect("/admin/account?first=1");
    // Outside outreach-day hours, only the super admin (or someone they extended) gets in.
    if (!(await dashboardOpen(admin))) redirect("/admin/closed");
    if (!allows(admin, access)) redirect(`${homeFor(admin)}?denied=1`);
  }
  return admin;
}
