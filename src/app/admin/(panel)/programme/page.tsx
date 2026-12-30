import { CanEdit } from "@/components/admin/CanEdit";
import type { ProgrammeArea, VolunteerTeam } from "@prisma/client";
import { ICON_NAMES } from "@/components/Icon";
import { FrenchFields, NAME_AND_DESCRIPTION } from "@/components/admin/FrenchFields";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteArea, deleteTeam, saveArea, saveTeam } from "./actions";

export const metadata = { title: "Programme" };

function AreaForm({ area }: { area?: ProgrammeArea }) {
  const key = area?.id ?? "new";
  return (
    <form className="admin-form service-form" action={saveArea}>
      {area && <input type="hidden" name="id" value={area.id} />}
      <div className="field field--half">
        <label className="field__label" htmlFor={`area-name-${key}`}>
          Name
        </label>
        <input className="field__input" id={`area-name-${key}`} name="name" defaultValue={area?.name} required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`area-icon-${key}`}>
          Icon
        </label>
        <select className="field__input" id={`area-icon-${key}`} name="icon" defaultValue={area?.icon ?? "plus"}>
          {ICON_NAMES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`area-description-${key}`}>
          Description
        </label>
        <input className="field__input" id={`area-description-${key}`} name="description" defaultValue={area?.description} required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`area-order-${key}`}>
          Position
        </label>
        <input className="field__input" id={`area-order-${key}`} name="order" type="number" defaultValue={area?.order ?? 0} />
      </div>
      <FrenchFields fields={NAME_AND_DESCRIPTION} value={area?.fr} idPrefix={`area-${key}`} />
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit">
          {area ? "Save" : "Add area"}
        </button>
        {area && (
          <button className="admin-button admin-button--danger" type="submit" formAction={deleteArea} formNoValidate>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

function TeamForm({ team }: { team?: VolunteerTeam }) {
  const key = team?.id ?? "new";
  return (
    <form className="admin-form service-form" action={saveTeam}>
      {team && <input type="hidden" name="id" value={team.id} />}
      <div className="field field--half">
        <label className="field__label" htmlFor={`team-name-${key}`}>
          Team
        </label>
        <input className="field__input" id={`team-name-${key}`} name="name" defaultValue={team?.name} required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`team-order-${key}`}>
          Position
        </label>
        <input className="field__input" id={`team-order-${key}`} name="order" type="number" defaultValue={team?.order ?? 0} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`team-description-${key}`}>
          What the team does
        </label>
        <input className="field__input" id={`team-description-${key}`} name="description" defaultValue={team?.description} required />
      </div>
      <label className="field__check">
        <input type="checkbox" name="isPublic" defaultChecked={team?.isPublic ?? true} />
        <span>Visitors can choose this team when they sign up</span>
      </label>
      <FrenchFields fields={NAME_AND_DESCRIPTION} value={team?.fr} idPrefix={`team-${key}`} />
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit">
          {team ? "Save" : "Add team"}
        </button>
        {team && (
          <button className="admin-button admin-button--danger" type="submit" formAction={deleteTeam} formNoValidate>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

export default async function ProgrammePage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireViewer("programme");
  const query = await searchParams;
  const [areas, teams] = await Promise.all([db.programmeArea.findMany({ orderBy: { order: "asc" } }), db.volunteerTeam.findMany({ orderBy: { order: "asc" } })]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Programme</h1>
          <p className="admin-head__sub">What Healing &amp; Hope Bridge does all year, and the teams volunteers can join.</p>
        </div>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">Saved.</p>}

      <section className="admin-card" id="areas">
        <h2 className="admin-card__title">What we do</h2>
        <p className="admin-card__hint">These standing areas appear on the home page and under “What we do”.</p>
        {areas.map((area) => (
          <CanEdit area="programme" locked key={area.id}>
            <AreaForm area={area} />
          </CanEdit>
        ))}
        <CanEdit area="programme">
          <h3 className="admin-card__subtitle">Add an area</h3>
          <AreaForm />
        </CanEdit>
      </section>

      <section className="admin-card" id="teams">
        <h2 className="admin-card__title">Volunteer teams</h2>
        <p className="admin-card__hint">Shown under “Be a volunteer” and offered on the sign-up form, unless unticked. You can assign volunteers to any team.</p>
        {teams.map((team) => (
          <CanEdit area="programme" locked key={team.id}>
            <TeamForm team={team} />
          </CanEdit>
        ))}
        <CanEdit area="programme">
          <h3 className="admin-card__subtitle">Add a team</h3>
          <TeamForm />
        </CanEdit>
      </section>
    </>
  );
}
