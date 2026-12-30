import { CanEdit } from "@/components/admin/CanEdit";
import type { TeamRole } from "@prisma/client";
import { AREAS, AREA_LABELS, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteRole, saveRole } from "./actions";

export const metadata = { title: "Roles" };

function RoleForm({ role, holders }: { role?: TeamRole; holders?: number }) {
  const key = role?.id ?? "new";
  return (
    <form className="admin-form" action={saveRole}>
      {role && <input type="hidden" name="id" value={role.id} />}
      <div className="field field--half">
        <label className="field__label" htmlFor={`role-name-${key}`}>
          Role name
        </label>
        <input className="field__input" id={`role-name-${key}`} name="name" defaultValue={role?.name} maxLength={60} required />
      </div>
      <fieldset className="field">
        <legend className="field__label">Can open</legend>
        {AREAS.map((area) => (
          <label className="field__check" key={area}>
            <input type="checkbox" name="access" value={area} defaultChecked={role?.access.includes(area)} />
            <span>{AREA_LABELS[area]}</span>
          </label>
        ))}
      </fieldset>
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit">
          {role ? "Save role" : "Create role"}
        </button>
        {role && (
          <button className="admin-button admin-button--danger" type="submit" formAction={deleteRole} formNoValidate disabled={Boolean(holders)} title={holders ? "Move its logins to another role first" : undefined}>
            Remove role
          </button>
        )}
      </div>
    </form>
  );
}

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireViewer("owner");
  const [roles, query] = await Promise.all([db.teamRole.findMany({ include: { _count: { select: { users: true } } }, orderBy: { name: "asc" } }), searchParams]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Roles</h1>
          <p className="admin-head__sub">Team roles decide which pages a login can open. Give someone a role under Team logins.</p>
        </div>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">{query.saved}</p>}

      <p className="notice notice--info">
        Checking in blood donors is only for the Medical lead (and the super admin). Settings, team logins, roles and the activity log are only for the super
        admin. Neither can be given to a team role. An overseer can open every page but change nothing.
      </p>

      {roles.map((role) => (
        <section className="admin-card" key={role.id}>
          <h2 className="admin-card__title">
            {role.name}{" "}
            <span className="admin-badge">
              {role._count.users} login{role._count.users === 1 ? "" : "s"}
            </span>
          </h2>
          <CanEdit area="owner" locked>
            <RoleForm role={role} holders={role._count.users} />
          </CanEdit>
        </section>
      ))}

      <CanEdit area="owner">
        <section className="admin-card">
          <h2 className="admin-card__title">Create a role</h2>
          <RoleForm />
        </section>
      </CanEdit>
    </>
  );
}
