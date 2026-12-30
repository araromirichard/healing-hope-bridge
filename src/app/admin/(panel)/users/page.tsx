import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { ROLE_LABELS, can, requireViewer, roleName } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { isBuiltIn } from "@/lib/team-access";
import { extendAccess, extendEveryone, inviteUser, resendTemporaryPassword, updateUser } from "./actions";

export const metadata = { title: "Team logins" };

/** The role picker: the two built-in roles, then every team role. Medical lead is left out while someone else holds it. */
function RoleSelect({ id, value, leadTaken, teamRoles }: { id: string; value?: string; leadTaken: boolean; teamRoles: { id: string; name: string }[] }) {
  return (
    <select className="field__input" id={id} name="role" defaultValue={value ?? (teamRoles[0] ? `team:${teamRoles[0].id}` : "")} required>
      {!value && !teamRoles.length && <option value="">Create a team role first</option>}
      {teamRoles.map((role) => (
        <option key={role.id} value={`team:${role.id}`}>
          {role.name}
        </option>
      ))}
      {(!leadTaken || value === "MEDICAL_LEAD") && <option value="MEDICAL_LEAD">{ROLE_LABELS.MEDICAL_LEAD}</option>}
      <option value="OVERSEER">{ROLE_LABELS.OVERSEER}</option>
      <option value="OWNER">{ROLE_LABELS.OWNER}</option>
    </select>
  );
}

/** "2026-12-19T16:00" in Lagos, for a datetime-local input. */
const lagosInput = (d: Date) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 16);

/** The picker's value for a login: "OWNER", "MEDICAL_LEAD", or "team:<id>". Admins from before team roles show as Admin. */
const roleValue = (user: { role: string; teamRoleId: string | null }, adminRoleId?: string) =>
  isBuiltIn(user.role) ? user.role : user.teamRoleId ? `team:${user.teamRoleId}` : adminRoleId ? `team:${adminRoleId}` : undefined;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const admin = await requireViewer("owner");
  const [users, teamRoles, query] = await Promise.all([
    db.adminUser.findMany({ include: { teamRole: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }] }),
    db.teamRole.findMany({ orderBy: { name: "asc" } }),
    searchParams,
  ]);
  const leadTaken = users.some((u) => u.role === "MEDICAL_LEAD");
  const now = new Date();
  const adminRoleId = teamRoles.find((r) => r.name === "Admin")?.id;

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
            {roleName(user)} · {user.email} · {user.lastLoginAt ? `last signed in ${formatDateTime(user.lastLoginAt)}` : "never signed in"}
            {user.tempPasswordExpiresAt &&
              (user.tempPasswordExpiresAt > now ? ` · temporary password until ${formatDateTime(user.tempPasswordExpiresAt)}` : " · temporary password expired")}
            {isBuiltIn(user.role) && user.role !== "OWNER" && " · can sign in any time"}
            {!isBuiltIn(user.role) &&
              (user.anyTime
                ? " · can sign in any time"
                : user.accessExtendedUntil && user.accessExtendedUntil > now
                  ? ` · access extended until ${formatDateTime(user.accessExtendedUntil)}`
                  : " · outreach-day hours only")}
          </p>
          <CanEdit area="owner">
            <form className="admin-form" action={updateUser}>
              <input type="hidden" name="id" value={user.id} />
              <div className="field field--half">
                <label className="field__label" htmlFor={`email-${user.id}`}>
                  Email
                </label>
                <input className="field__input" id={`email-${user.id}`} name="email" type="email" autoComplete="off" defaultValue={user.email} required />
              </div>
              <div className="field field--half">
                <label className="field__label" htmlFor={`role-${user.id}`}>
                  Role
                </label>
                <RoleSelect id={`role-${user.id}`} value={roleValue(user, adminRoleId)} leadTaken={leadTaken} teamRoles={teamRoles} />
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
                {!isBuiltIn(user.role) && (
                  <label className="field__check">
                    <input type="checkbox" name="anyTime" defaultChecked={user.anyTime} />
                    <span>Can sign in any time, not only 8 am to 4 pm on outreach days</span>
                  </label>
                )}
              </div>
              <div className="admin-form__actions">
                <button className="admin-button admin-button--primary" type="submit">
                  Save
                </button>
              </div>
            </form>
          </CanEdit>
          {can(admin, "owner") && user.id !== admin.id && (
            <div className="admin-form">
              {!isBuiltIn(user.role) && (
                <form className="admin-form admin-form--inline" action={extendAccess}>
                  <input type="hidden" name="id" value={user.id} />
                  <div className="field">
                    <label className="field__label" htmlFor={`until-${user.id}`}>
                      Extend access until (Lagos time)
                    </label>
                    <input
                      className="field__input"
                      id={`until-${user.id}`}
                      name="until"
                      type="datetime-local"
                      defaultValue={user.accessExtendedUntil && user.accessExtendedUntil > now ? lagosInput(user.accessExtendedUntil) : undefined}
                    />
                  </div>
                  <button className="admin-button" type="submit">
                    Extend access
                  </button>
                  {user.accessExtendedUntil && user.accessExtendedUntil > now && (
                    <button className="admin-button" type="submit" name="end" value="1" formNoValidate>
                      End extension
                    </button>
                  )}
                </form>
              )}
              <form action={resendTemporaryPassword}>
                <input type="hidden" name="id" value={user.id} />
                <button className="admin-button" type="submit">
                  Send new temporary password
                </button>
              </form>
            </div>
          )}
        </section>
      ))}

      <CanEdit area="owner">
        <section className="admin-card">
          <h2 className="admin-card__title">Add a login</h2>
          <p className="admin-card__hint">
            They are emailed a welcome with a temporary password that works for 24 hours, and choose their own password when they first sign in.
          </p>
          <form className="admin-form" action={inviteUser}>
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
              <RoleSelect id="role-new" leadTaken={leadTaken} teamRoles={teamRoles} />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="name">
                Name <span className="field__optional">(optional)</span>
              </label>
              <input className="field__input" id="name" name="name" />
            </div>
            <div className="admin-form__actions">
              <button className="admin-button admin-button--primary" type="submit">
                Create login and send welcome email
              </button>
            </div>
          </form>
        </section>
      </CanEdit>

      <section className="admin-card">
        <h2 className="admin-card__title">Team access hours</h2>
        <p className="admin-card__hint">
          Team roles can use the dashboard only on outreach days, from 8:00 am to 4:00 pm. The super admin, the Medical lead and overseers can sign in at any time. Outside those hours they see a “dashboard
          closed” page. Extend access for one person on their card above, or for everyone here.
        </p>
        <CanEdit area="owner">
          <form className="admin-form admin-form--inline" action={extendEveryone}>
            <div className="field">
              <label className="field__label" htmlFor="until-all">
                Extend everyone until (Lagos time)
              </label>
              <input className="field__input" id="until-all" name="until" type="datetime-local" />
            </div>
            <button className="admin-button" type="submit">
              Extend for everyone
            </button>
            <button className="admin-button" type="submit" name="end" value="1" formNoValidate>
              End all extensions
            </button>
          </form>
        </CanEdit>
      </section>

      <section className="admin-card">
        <h2 className="admin-card__title">What each role can do</h2>
        <table className="admin-table">
          <tbody>
            <tr>
              <td className="admin-table__strong">{ROLE_LABELS.OWNER}</td>
              <td>Everything, including settings, team logins, roles, and the Medical lead’s email.</td>
            </tr>
            <tr>
              <td className="admin-table__strong">{ROLE_LABELS.MEDICAL_LEAD}</td>
              <td>Checks in blood donors and records their day, adds walk-ins, and registers patients. Can sign in at any time. Only one person holds this role.</td>
            </tr>
            <tr>
              <td className="admin-table__strong">{ROLE_LABELS.OVERSEER}</td>
              <td>Opens every page and downloads the lists, but cannot add, change, send or remove anything. Can sign in at any time.</td>
            </tr>
            <tr>
              <td className="admin-table__strong">Team roles</td>
              <td>
                {teamRoles.map((r) => r.name).join(", ") || "None yet"}: each opens the pages chosen for it under <Link href="/admin/roles">Roles</Link>.
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </>
  );
}
