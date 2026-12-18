import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin, homeFor } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/format";
import { dashboardOpen, nextOpeningFor } from "@/lib/team-access";
import { logout } from "../login/actions";
import { LoginShell } from "../login/LoginShell";

export const metadata: Metadata = { title: "Dashboard closed", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where team logins land outside outreach-day hours. */
export default async function ClosedPage() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (await dashboardOpen(admin)) redirect(homeFor(admin));
  const opens = await nextOpeningFor();

  return (
    <LoginShell title="The dashboard is closed" lead="The team dashboard opens on outreach days, from 8:00 am to 4:00 pm.">
      <p className="notice notice--info admin-login__notice" role="status">
        {opens ? `It next opens on ${formatDate(opens)} at ${formatTime(opens)}.` : "No outreach is scheduled yet. The super admin will let you know when it opens."}
      </p>
      <p className="admin-login__foot">If you need access at another time, ask the super admin to extend it.</p>
      <p className="admin-login__foot">
        <Link href="/admin/account">My account</Link> (change your password)
      </p>
      <form action={logout} className="admin-login__foot">
        <button className="admin-button" type="submit">
          Sign out
        </button>
      </form>
    </LoginShell>
  );
}
