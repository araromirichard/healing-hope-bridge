import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { PAGES, canView, homeFor, requireAdmin, roleName } from "@/lib/auth";
import { dashboardOpen } from "@/lib/team-access";
import { logout } from "../login/actions";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | HHB team" }, robots: { index: false } };
export const dynamic = "force-dynamic";


export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Pages and actions each check again; this keeps the shell itself private.
  const admin = await requireAdmin();
  // While the dashboard is closed to them, or they still have a temporary password, only My account is offered.
  const usable = !admin.tempPasswordExpiresAt && (await dashboardOpen(admin));
  const links = [...PAGES.filter((item) => usable && canView(admin, item.access)).map(({ href, label }) => ({ href, label })), { href: "/admin/account", label: "My account" }];

  return (
    <div className="admin">
      <aside className="admin__side">
        <Brand href={usable ? homeFor(admin) : "/admin/account"} />
        <AdminNav links={links} />
        <div className="admin__user">
          <span className="admin__user-name">{admin.name}</span>
          <span className="admin__user-role">{roleName(admin)}</span>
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
      <main className="admin__main">
        {admin.role === "OVERSEER" && usable && <p className="notice notice--info admin__view-only">View only. You can see everything, but change nothing except your own password.</p>}
        {children}
      </main>
    </div>
  );
}
