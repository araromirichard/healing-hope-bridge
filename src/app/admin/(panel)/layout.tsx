import type { AdminRole } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ROLE_LABELS, hasRole, requireAdmin } from "@/lib/auth";
import { logout } from "../login/actions";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | HHB team" }, robots: { index: false } };
export const dynamic = "force-dynamic";

const NAV: { href: string; label: string; min: AdminRole }[] = [
  { href: "/admin", label: "Dashboard", min: "DESK" },
  { href: "/admin/check-in", label: "Check-in", min: "DESK" },
  { href: "/admin/people", label: "People", min: "COORDINATOR" },
  { href: "/admin/volunteers", label: "Volunteers", min: "COORDINATOR" },
  { href: "/admin/gifts", label: "Gifts", min: "COORDINATOR" },
  { href: "/admin/outreaches", label: "Outreaches", min: "COORDINATOR" },
  { href: "/admin/impact", label: "Results", min: "COORDINATOR" },
  { href: "/admin/media", label: "Media", min: "COORDINATOR" },
  { href: "/admin/programme", label: "Programme", min: "COORDINATOR" },
  { href: "/admin/enquiries", label: "Enquiries", min: "COORDINATOR" },
  { href: "/admin/settings", label: "Settings", min: "OWNER" },
  { href: "/admin/users", label: "Team logins", min: "OWNER" },
  { href: "/admin/audit", label: "Activity log", min: "OWNER" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Pages and actions each check again; this keeps the shell itself private.
  const admin = await requireAdmin("DESK");
  const links = NAV.filter((item) => hasRole(admin, item.min)).map(({ href, label }) => ({ href, label }));

  return (
    <div className="admin">
      <aside className="admin__side">
        <Brand href="/admin" />
        <AdminNav links={links} />
        <div className="admin__user">
          <span className="admin__user-name">{admin.name}</span>
          <span className="admin__user-role">{ROLE_LABELS[admin.role]}</span>
          <form action={logout}>
            <button className="admin__logout" type="submit">
              Sign out
            </button>
          </form>
          <Link className="admin__site-link" href="/" target="_blank">
            View site
          </Link>
        </div>
      </aside>
      <main className="admin__main">{children}</main>
    </div>
  );
}
