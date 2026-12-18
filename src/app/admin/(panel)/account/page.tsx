import { requireAdmin, roleName } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { dashboardOpen, nextOpeningFor } from "@/lib/team-access";
import { changePassword } from "./actions";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const open = await dashboardOpen(admin);
  const opens = open ? null : await nextOpeningFor();

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">My account</h1>
          <p className="admin-head__sub">
            {admin.name} · {admin.email} · {roleName(admin)}
          </p>
        </div>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">{query.saved}</p>}
      {admin.tempPasswordExpiresAt && (
        <p className="notice notice--info">
          Welcome. Before anything else, replace the temporary password you were sent with one of your own. The temporary password stops working at{" "}
          {formatDateTime(admin.tempPasswordExpiresAt)}.
        </p>
      )}
      {!admin.tempPasswordExpiresAt && !open && (
        <p className="notice notice--info">
          The team dashboard is closed right now. It opens on outreach days from 8:00 am to 4:00 pm{opens ? `; next on ${formatDateTime(opens)}` : ""}.
        </p>
      )}

      <section className="admin-card">
        <h2 className="admin-card__title">Change your password</h2>
        <p className="admin-card__hint">At least 12 characters. If you were sent a temporary password, change it here. Only the super admin can change your email.</p>
        <form className="admin-form" action={changePassword}>
          <div className="field">
            <label className="field__label" htmlFor="current">
              {admin.tempPasswordExpiresAt ? "Temporary password (from your email)" : "Current password"}
            </label>
            <input className="field__input" id="current" name="current" type="password" autoComplete="current-password" required />
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="password">
              New password
            </label>
            <input className="field__input" id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="confirm">
              New password again
            </label>
            <input className="field__input" id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
          </div>
          <div className="admin-form__actions">
            <button className="admin-button admin-button--primary" type="submit">
              Change password
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
