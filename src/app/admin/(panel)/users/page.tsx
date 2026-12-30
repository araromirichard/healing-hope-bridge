import { CanEdit } from "@/components/admin/CanEdit";
import { Modal } from "@/components/admin/Modal";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import Link from "next/link";
import { ROLE_LABELS, can, requireViewer, roleName } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { isBuiltIn } from "@/lib/team-access";
import { AddLoginForm, EditLogin, type RoleOption } from "./LoginForms";
import { extendEveryone } from "./actions";

export const metadata = { title: "Team logins" };

/** "2026-12-19T16:00" in Lagos, for a datetime-local input. */
const lagosInput = (d: Date) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 16);

/** The picker's value for a login: "OWNER", "MEDICAL_LEAD", or "team:<id>". Admins from before team roles show as Admin. */
const roleValue = (user: { role: string; teamRoleId: string | null }, adminRoleId?: string) =>
  isBuiltIn(user.role) ? user.role : user.teamRoleId ? `team:${user.teamRoleId}` : adminRoleId ? `team:${adminRoleId}` : undefined;

const SIZE = 20;

/** When a login can use the dashboard, for the Access column. */
function accessLabel(user: { role: string; isActive: boolean; anyTime: boolean; accessExtendedUntil: Date | null }, now: Date) {
  if (!user.isActive) return <span className="admin-badge admin-badge--red">Deactivated</span>;
  if (isBuiltIn(user.role) || user.anyTime) return "Any time";
  return (
    <>
      Outreach days only
      {user.accessExtendedUntil && user.accessExtendedUntil > now && <div className="admin-table__muted">Extended until {formatDateTime(user.accessExtendedUntil)}</div>}
    </>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; page?: string; edit?: string; add?: string }> }) {
  const admin = await requireViewer("owner");
  const editable = can(admin, "owner");
  const query = await searchParams;
  const total = await db.adminUser.count();
  const paging = slice(pageFrom(query.page), total, SIZE);
  const [users, teamRoles, lead, editing] = await Promise.all([
    db.adminUser.findMany({ include: { teamRole: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }, { id: "asc" }], skip: paging.skip, take: paging.take }),
    db.teamRole.findMany({ orderBy: { name: "asc" } }),
    db.adminUser.findFirst({ where: { role: "MEDICAL_LEAD" }, select: { id: true } }),
    editable && query.edit ? db.adminUser.findUnique({ where: { id: query.edit } }) : null,
  ]);
  const now = new Date();
  const adminRoleId = teamRoles.find((r) => r.name === "Admin")?.id;
  const adding = editable && !editing && query.add !== undefined;

  // Medical lead is left out while someone else holds it.
  const roles: RoleOption[] = [
    ...teamRoles.map((role): RoleOption => [`team:${role.id}`, role.name]),
    ...(!lead || lead.id === editing?.id ? [["MEDICAL_LEAD", ROLE_LABELS.MEDICAL_LEAD] as RoleOption] : []),
    ["OVERSEER", ROLE_LABELS.OVERSEER],
    ["OWNER", ROLE_LABELS.OWNER],
  ];
  const href = (extra?: string) => {
    const search = [paging.page > 1 && `page=${paging.page}`, extra].filter(Boolean).join("&");
    return `/admin/users${search ? `?${search}` : ""}`;
  };

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Team logins</h1>
          <p className="admin-head__sub">Give each person their own login. Never share one between people.</p>
        </div>
        {editable && (
          <Link className="admin-button admin-button--primary" href={href("add=1")} scroll={false}>
            Add a login
          </Link>
        )}
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && (
        <p className="notice notice--success" role="status">
          {query.saved}
        </p>
      )}

      <div className="admin-table__wrap">
        <table className="admin-table admin-table--middle">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Last signed in</th>
              <th>Access</th>
              {editable && <th className="admin-table__action" aria-label="Edit" />}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>
                  <span className="admin-table__strong">{user.name}</span> {user.id === admin.id && <span className="admin-badge">You</span>}
                  <div className="admin-table__muted">{user.email}</div>
                </td>
                <td>{roleName(user)}</td>
                <td>
                  {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : <span className="admin-table__muted">Never</span>}
                  {user.tempPasswordExpiresAt && (
                    <div className="admin-table__muted">{user.tempPasswordExpiresAt > now ? `Temporary password until ${formatDateTime(user.tempPasswordExpiresAt)}` : "Temporary password expired"}</div>
                  )}
                </td>
                <td>{accessLabel(user, now)}</td>
                {editable && (
                  <td className="admin-table__action">
                    <Link className="admin-button" href={href(`edit=${user.id}`)} scroll={false} aria-label={`Edit ${user.name}`}>
                      Edit
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager path="/admin/users" params={{}} page={paging.page} total={total} size={SIZE} />

      {editing && (
        <Modal key={editing.id} title={`Edit ${editing.name}`} closeHref={href()}>
          <EditLogin
            login={{
              id: editing.id,
              name: editing.name,
              email: editing.email,
              role: roleValue(editing, adminRoleId) ?? "",
              isActive: editing.isActive,
              anyTime: editing.anyTime,
              extendedUntil: editing.accessExtendedUntil && editing.accessExtendedUntil > now ? lagosInput(editing.accessExtendedUntil) : null,
              isSelf: editing.id === admin.id,
              hasHours: !isBuiltIn(editing.role),
            }}
            roles={roles}
            page={paging.page}
          />
        </Modal>
      )}
      {adding && (
        <Modal key="add" title="Add a login" closeHref={href()}>
          <AddLoginForm roles={roles} />
        </Modal>
      )}

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">Team access hours</h2>
        <p className="admin-card__hint">
          Team roles can use the dashboard only on outreach days, from 8:00 am to 4:00 pm. The super admin, the Medical lead and overseers can sign in at any time. Outside those hours they see a “dashboard
          closed” page. Extend access for one person with Edit in the table, or for everyone here.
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
        <table className="admin-table admin-table--labels">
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
