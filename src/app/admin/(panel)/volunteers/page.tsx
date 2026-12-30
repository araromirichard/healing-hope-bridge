import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import { pickOutreach, volunteerWhere } from "@/lib/admin";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { displayPhone } from "@/lib/phone";
import { SendButton } from "@/components/admin/SendButton";
import { addToOutreach, addVolunteer, assignTeam, thankVolunteers } from "./actions";

export const metadata = { title: "Volunteers" };

const SIZE = 50;

export default async function VolunteersPage({ searchParams }: { searchParams: Promise<{ outreach?: string; health?: string; q?: string; added?: string; error?: string; thanked?: string; thankError?: string; page?: string; spage?: string }> }) {
  await requireViewer("volunteers");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);
  const healthOnly = params.health === "1";
  const q = (params.q ?? "").trim().slice(0, 100);

  const [teams, volunteers] = await Promise.all([
    db.volunteerTeam.findMany({ orderBy: { order: "asc" } }),
    db.volunteer.findMany({
      where: volunteerWhere({ healthOnly, q }),
      include: { preferredTeam: true, person: { include: { participations: { where: { outreachId: selected?.id ?? "none" } } } } },
      orderBy: { person: { fullName: "asc" } },
    }),
  ]);

  // Everyone the thank-you goes to, whatever the search shows.
  const volunteerTotal = selected ? await db.participation.count({ where: { outreachId: selected.id, isVolunteer: true } }) : 0;
  const allInOutreach = volunteers.filter((v) => v.person.participations.some((p) => p.isVolunteer));
  const allStanding = volunteers.filter((v) => !v.person.participations.some((p) => p.isVolunteer));
  // Each table is paged on its own.
  const inPage = slice(pageFrom(params.page), allInOutreach.length, SIZE);
  const standingPage = slice(pageFrom(params.spage), allStanding.length, SIZE);
  const inOutreach = allInOutreach.slice(inPage.skip, inPage.skip + inPage.take);
  const standing = allStanding.slice(standingPage.skip, standingPage.skip + standingPage.take);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Volunteers</h1>
          <p className="admin-head__sub">
            {volunteers.length} on the team{selected ? ` · ${allInOutreach.length} in ${selected.title}` : ""}
          </p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={selected?.id} hidden={{ health: healthOnly ? "1" : "", q }} />
      </header>

      {params.added && <p className="notice notice--success">{params.added}</p>}
      {params.error && <p className="notice">{params.error}</p>}

      <CanEdit area="volunteers">
        {selected && (
          <section className="admin-card" id="thanks">
            <h2 className="admin-card__title">Thank volunteers</h2>
            {params.thanked && <p className="notice notice--success">Thank-you sent: {params.thanked}.</p>}
            {params.thankError && <p className="notice">{params.thankError}</p>}
            <p className="admin-card__hint">
              Thanks all {volunteerTotal} volunteers in {selected.title}, naming the station they served at: by email, and by text once SMS is connected under Settings. Anyone already thanked is skipped, so it is safe to press again.
            </p>
            <form action={thankVolunteers}>
              <input type="hidden" name="outreachId" value={selected.id} />
              <SendButton className="admin-button admin-button--primary" disabled={volunteerTotal === 0}>
                Send thank-you to volunteers
              </SendButton>
            </form>
          </section>
        )}

        <section className="admin-card" id="add">
          <h2 className="admin-card__title">Add a volunteer</h2>
          <p className="admin-card__hint">For someone serving at a station, such as counselling or media. No login is made: they do not use the dashboard.</p>
          <form className="admin-form" action={addVolunteer}>
            {selected && <input type="hidden" name="outreachId" value={selected.id} />}
            <div className="field field--half">
              <label className="field__label" htmlFor="volunteer-name">
                Name
              </label>
              <input className="field__input" id="volunteer-name" name="fullName" autoComplete="off" required />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="volunteer-email">
                Email
              </label>
              <input className="field__input" id="volunteer-email" name="email" type="email" autoComplete="off" required />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="volunteer-team">
                Station
              </label>
              <select className="field__input" id="volunteer-team" name="teamId" required defaultValue="">
                <option value="" disabled>
                  Choose
                </option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              {selected && (
                <label className="field__check">
                  <input type="checkbox" name="serving" defaultChecked />
                  <span>Serving at {selected.title}</span>
                </label>
              )}
              <label className="field__check">
                <input type="checkbox" name="consent" required />
                <span>They agreed to their details being kept and to hear about future outreaches.</span>
              </label>
            </div>
            <div className="admin-form__actions">
              <button className="admin-button admin-button--primary" type="submit">
                Add volunteer
              </button>
            </div>
          </form>
        </section>
      </CanEdit>

      <p className="admin-head__actions">
        <a className="admin-button" href={`/admin/volunteers/export?${new URLSearchParams({ outreach: selected?.id ?? "all", ...(healthOnly ? { health: "1" } : {}), ...(q ? { q } : {}) })}`}>
          Download CSV
        </a>
        <Link className={healthOnly ? "admin-button" : "admin-button admin-button--on"} href={`/admin/volunteers?outreach=${selected?.id ?? ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}>
          Everyone
        </Link>
        <Link className={healthOnly ? "admin-button admin-button--on" : "admin-button"} href={`/admin/volunteers?outreach=${selected?.id ?? ""}&health=1${q ? `&q=${encodeURIComponent(q)}` : ""}`}>
          Health professionals
        </Link>
      </p>

      <form className="admin-filters" method="get" id="search">
        {selected && <input type="hidden" name="outreach" value={selected.id} />}
        {healthOnly && <input type="hidden" name="health" value="1" />}
        <div className="field field--grow">
          <label className="field__label" htmlFor="volunteer-q">
            Find a volunteer
          </label>
          <input className="field__input" id="volunteer-q" name="q" type="search" placeholder="Name, email, phone, reference or station" defaultValue={q} />
        </div>
        <button className="admin-button admin-button--primary" type="submit">
          Search
        </button>
        {q && (
          <a className="admin-button" href={`/admin/volunteers?${new URLSearchParams({ ...(selected ? { outreach: selected.id } : {}), ...(healthOnly ? { health: "1" } : {}) })}`}>
            Clear
          </a>
        )}
      </form>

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
                      {q ? "No volunteer in this outreach matches." : "No volunteers for this outreach yet."}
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
                        <CanEdit area="volunteers" locked>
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
                        </CanEdit>
                      </td>
                      <td>{part.served ? <span className="admin-badge admin-badge--green">Served</span> : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager path="/admin/volunteers" params={params} page={inPage.page} total={allInOutreach.length} size={SIZE} />
        </section>
      )}

      <section className="admin-card" id="standing">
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
                    {q ? "No one else on the team matches." : "No one else on the team."}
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
                      <CanEdit area="volunteers">
                        <form action={addToOutreach}>
                          <input type="hidden" name="personId" value={v.personId} />
                          <input type="hidden" name="outreachId" value={selected.id} />
                          <button className="admin-button" type="submit">
                            Add to this outreach
                          </button>
                        </form>
                      </CanEdit>
                    ) : (
                      !v.person.futureContact && <span className="admin-table__muted">Did not ask to be contacted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager path="/admin/volunteers" params={params} page={standingPage.page} total={allStanding.length} size={SIZE} param="spage" anchor="standing" />
      </section>
    </>
  );
}
