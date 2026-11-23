import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { pickOutreach } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { displayPhone } from "@/lib/phone";
import { addToOutreach, assignTeam } from "./actions";

export const metadata = { title: "Volunteers" };

export default async function VolunteersPage({ searchParams }: { searchParams: Promise<{ outreach?: string; health?: string }> }) {
  await requireAdmin("COORDINATOR");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);
  const healthOnly = params.health === "1";

  const [teams, volunteers] = await Promise.all([
    db.volunteerTeam.findMany({ orderBy: { order: "asc" } }),
    db.volunteer.findMany({
      where: healthOnly ? { isHealthProfessional: true } : {},
      include: { preferredTeam: true, person: { include: { participations: { where: { outreachId: selected?.id ?? "none" } } } } },
      orderBy: { person: { fullName: "asc" } },
    }),
  ]);

  const inOutreach = volunteers.filter((v) => v.person.participations.some((p) => p.isVolunteer));
  const standing = volunteers.filter((v) => !v.person.participations.some((p) => p.isVolunteer));

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Volunteers</h1>
          <p className="admin-head__sub">
            {volunteers.length} on the team{selected ? ` · ${inOutreach.length} in ${selected.title}` : ""}
          </p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={selected?.id} hidden={{ health: healthOnly ? "1" : "" }} />
      </header>

      <p className="admin-head__actions">
        <Link className={healthOnly ? "admin-button" : "admin-button admin-button--on"} href={`/admin/volunteers?outreach=${selected?.id ?? ""}`}>
          Everyone
        </Link>
        <Link className={healthOnly ? "admin-button admin-button--on" : "admin-button"} href={`/admin/volunteers?outreach=${selected?.id ?? ""}&health=1`}>
          Health professionals
        </Link>
      </p>

      {selected && (
        <section className="admin-card">
          <h2 className="admin-card__title">In {selected.title}</h2>
          <div className="admin-table__wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Prefers</th>
                  <th>Field</th>
                  <th>Team for this outreach</th>
                  <th>Served</th>
                </tr>
              </thead>
              <tbody>
                {inOutreach.length === 0 && (
                  <tr>
                    <td className="admin-table__empty" colSpan={6}>
                      No volunteers for this outreach yet.
                    </td>
                  </tr>
                )}
                {inOutreach.map((v) => {
                  const part = v.person.participations[0];
                  return (
                    <tr key={v.id}>
                      <td>
                        <Link className="admin-table__strong" href={`/admin/people/${v.personId}`}>
                          {v.person.fullName}
                        </Link>
                        {v.note && <div className="admin-table__muted">{v.note}</div>}
                      </td>
                      <td>{displayPhone(v.person.phone)}</td>
                      <td>{v.preferredTeam?.name ?? <span className="admin-table__muted">Anywhere</span>}</td>
                      <td>{v.isHealthProfessional ? (v.profession ?? "Health professional") : ""}</td>
                      <td>
                        <form className="admin-form admin-form--inline" action={assignTeam}>
                          <input type="hidden" name="participationId" value={part.id} />
                          <select className="field__input" name="teamId" defaultValue={part.assignedTeamId ?? ""} aria-label={`Team for ${v.person.fullName}`}>
                            <option value="">Not assigned</option>
                            {teams.map((team) => (
                              <option key={team.id} value={team.id}>
                                {team.name}
                              </option>
                            ))}
                          </select>
                          <button className="admin-button" type="submit">
                            Save
                          </button>
                        </form>
                      </td>
                      <td>{part.served ? <span className="admin-badge admin-badge--green">Served</span> : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="admin-card">
        <h2 className="admin-card__title">Standing team{selected ? ", not yet in this outreach" : ""}</h2>
        <p className="admin-card__hint">Volunteers stay on the team between outreaches. Only those who agreed to hear about future outreaches can be added to a new one.</p>
        <div className="admin-table__wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Prefers</th>
                <th>Field</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {standing.length === 0 && (
                <tr>
                  <td className="admin-table__empty" colSpan={5}>
                    No one else on the team.
                  </td>
                </tr>
              )}
              {standing.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link className="admin-table__strong" href={`/admin/people/${v.personId}`}>
                      {v.person.fullName}
                    </Link>
                  </td>
                  <td>{displayPhone(v.person.phone)}</td>
                  <td>{v.preferredTeam?.name ?? <span className="admin-table__muted">Anywhere</span>}</td>
                  <td>{v.isHealthProfessional ? (v.profession ?? "Health professional") : ""}</td>
                  <td>
                    {selected && v.person.futureContact ? (
                      <form action={addToOutreach}>
                        <input type="hidden" name="personId" value={v.personId} />
                        <input type="hidden" name="outreachId" value={selected.id} />
                        <button className="admin-button" type="submit">
                          Add to this outreach
                        </button>
                      </form>
                    ) : (
                      !v.person.futureContact && <span className="admin-table__muted">Did not ask to be contacted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
