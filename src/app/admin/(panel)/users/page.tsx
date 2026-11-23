import { ROLE_LABELS, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { addUser, updateUser } from "./actions";

export const metadata = { title: "Team logins" };

const ROLE_HELP = [
  ["Desk", "Check-in on the day: find people, mark them present, add walk-ins. Cannot export or delete."],
  ["Coordinator", "Everything Desk can do, plus people, export, volunteers, gifts, outreaches and enquiries."],
  ["Owner", "Everything, plus settings, account details, team logins and removing personal data."],
];

function RoleSelect({ id, defaultValue }: { id: string; defaultValue?: string }) {
  return (
    <select className="field__input" id={id} name="role" defaultValue={defaultValue ?? "DESK"}>
      {Object.entries(ROLE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const admin = await requireAdmin("OWNER");
  const [users, query] = await Promise.all([db.adminUser.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }] }), searchParams]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Team logins</h1>
          <p className="admin-head__sub">Give each person their own login. Never share one between people.</p>
        </div>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">{query.saved}</p>}

      {users.map((user) => (
        <section className="admin-card" key={user.id}>
          <h2 className="admin-card__title">
            {user.name} {user.id === admin.id && <span className="admin-badge">You</span>} {!user.isActive && <span className="admin-badge admin-badge--red">Deactivated</span>}
          </h2>
          <p className="admin-card__hint">
            {user.email} · {user.lastLoginAt ? `last signed in ${formatDateTime(user.lastLoginAt)}` : "never signed in"}
          </p>
          <form className="admin-form" action={updateUser}>
            <input type="hidden" name="id" value={user.id} />
            <div className="field field--half">
              <label className="field__label" htmlFor={`role-${user.id}`}>
                Role
              </label>
              <RoleSelect id={`role-${user.id}`} defaultValue={user.role} />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor={`password-${user.id}`}>
                New password <span className="field__optional">(leave empty to keep)</span>
              </label>
              <input className="field__input" id={`password-${user.id}`} name="password" type="password" autoComplete="new-password" minLength={12} />
            </div>
            <div className="field">
              <label className="field__check">
                <input type="checkbox" name="isActive" defaultChecked={user.isActive} />
                <span>Can sign in</span>
              </label>
            </div>
            <div className="admin-form__actions">
              <button className="admin-button admin-button--primary" type="submit">
                Save
              </button>
            </div>
          </form>
        </section>
      ))}

      <section className="admin-card">
        <h2 className="admin-card__title">Add a login</h2>
        <form className="admin-form" action={addUser}>
          <div className="field field--half">
            <label className="field__label" htmlFor="name">
              Name
            </label>
            <input className="field__input" id="name" name="name" required />
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="email">
              Email
            </label>
            <input className="field__input" id="email" name="email" type="email" autoComplete="off" required />
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="role-new">
              Role
            </label>
            <RoleSelect id="role-new" />
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="password">
              Password <span className="field__optional">(12 characters or more)</span>
            </label>
            <input className="field__input" id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
          </div>
          <div className="admin-form__actions">
            <button className="admin-button admin-button--primary" type="submit">
              Create login
            </button>
          </div>
        </form>
      </section>

      <section className="admin-card">
        <h2 className="admin-card__title">What each role can do</h2>
        <table className="admin-table">
          <tbody>
            {ROLE_HELP.map(([role, help]) => (
              <tr key={role}>
                <td className="admin-table__strong">{role}</td>
                <td>{help}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
