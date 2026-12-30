import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { DONATION_OUTCOMES, DONOR_STATUS_LABELS, GIFT_LABELS, donationOutcome, parsePeopleFilter, peopleWhere, personInclude, pickOutreach } from "@/lib/admin";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateCompact } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

const PAGE_SIZE = 50;
const OUTCOME_BADGES = { DONATED: "Donated", DEFERRED: "Deferred", NOT_COMPLETED: "Did not complete", PASSED: "Passed screening", NOT_SCREENED: "Not screened" } as const;

export const metadata = { title: "People" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireViewer("people");
  const params = await searchParams;
  const requested = typeof params.outreach === "string" ? params.outreach : undefined;
  const { outreaches, selected } = await pickOutreach(requested);
  const outreachId = requested === "all" ? undefined : selected?.id;
  const filter = parsePeopleFilter(params);
  const page = Math.max(1, Number(params.page) || 1);

  const where = peopleWhere({ ...filter, outreachId });
  // Unfiltered, the heading also says what the people are taking part as. One
  // person can be several (a donor who also volunteers), so these can add up to more than the total.
  const unfiltered = !filter.q && !filter.type && !filter.status && !filter.outcome;
  const kinds = [
    ["donor", "blood donor", "blood donors"],
    ["volunteer", "volunteer", "volunteers"],
    ["patient", "patient", "patients"],
    ["giver", "giver", "givers"],
  ] as const;
  const [total, people, breakdown] = await Promise.all([
    db.person.count({ where }),
    db.person.findMany({ where, include: personInclude(outreachId), orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    unfiltered
      ? Promise.all(kinds.map(async ([type, one, many]) => {
          const n = await db.person.count({ where: peopleWhere({ type, outreachId }) });
          return n ? `${n} ${n === 1 ? one : many}` : null;
        }))
      : [],
  ]);

  const query = new URLSearchParams();
  query.set("outreach", outreachId ?? "all");
  if (filter.q) query.set("q", filter.q);
  if (filter.type) query.set("type", filter.type);
  if (filter.status) query.set("status", filter.status);
  if (filter.outcome) query.set("outcome", filter.outcome);
  const pageLink = (n: number) => `/admin/people?${query}&page=${n}`;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">People</h1>
          <p className="admin-head__sub">
            {total} {total === 1 ? "person" : "people"}
            {outreachId ? ` in ${selected?.title}` : " on record"}
            {breakdown.filter(Boolean).map((part) => ` · ${part}`)}
          </p>
        </div>
        <div className="admin-head__actions">
          <CanEdit area="people">
            <Link className="admin-button" href="/admin/people/import">
              Import answers
            </Link>
          </CanEdit>
          {outreachId && (
            <a className="admin-button" href={`/admin/people/donor-list?outreach=${outreachId}`}>
              Donor list for hospital
            </a>
          )}
          <a className="admin-button" href={`/admin/people/export?${query}`}>
            Download CSV
          </a>
        </div>
      </header>

      <form className="admin-filters" method="get">
        <div className="field">
          <label className="field__label" htmlFor="outreach">
            Outreach
          </label>
          <select className="field__input" id="outreach" name="outreach" defaultValue={outreachId ?? "all"}>
            <option value="all">Everyone on record</option>
            {outreaches.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} · {formatDateCompact(o.startsAt)}
              </option>
            ))}
          </select>
        </div>
        <div className="field field--grow">
          <label className="field__label" htmlFor="q">
            Search
          </label>
          <input className="field__input" id="q" name="q" type="search" placeholder="Name, phone or reference" defaultValue={filter.q} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="type">
            Taking part as
          </label>
          <select className="field__input" id="type" name="type" defaultValue={filter.type}>
            <option value="">Anyone</option>
            <option value="donor">Blood donors</option>
            <option value="volunteer">Volunteers</option>
            <option value="giver">Givers</option>
            <option value="patient">Patients</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="status">
            Donor status
          </label>
          <select className="field__input" id="status" name="status" defaultValue={filter.status}>
            <option value="">Any</option>
            {Object.entries(DONOR_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="outcome">
            Donation outcome
          </label>
          <select className="field__input" id="outcome" name="outcome" defaultValue={filter.outcome}>
            <option value="">Any</option>
            {Object.entries(DONATION_OUTCOMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button className="admin-button admin-button--primary" type="submit">
          Filter
        </button>
      </form>

      <div className="admin-table__wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Reference</th>
              <th>Taking part</th>
              <th>Blood group</th>
              <th>Signed up</th>
            </tr>
          </thead>
          <tbody>
            {people.length === 0 && (
              <tr>
                <td className="admin-table__empty" colSpan={6}>
                  No one matches.
                </td>
              </tr>
            )}
            {people.map((person) => {
              const donor = person.participations.find((p) => p.isDonor);
              const outcome = donor ? donationOutcome(donor) : null;
              const volunteering = person.participations.some((p) => p.isVolunteer) || (!outreachId && person.volunteer);
              return (
                <tr key={person.id}>
                  <td>
                    <Link className="admin-table__strong" href={`/admin/people/${person.id}`}>
                      {person.fullName}
                    </Link>
                    {person.email && <div className="admin-table__muted">{person.email}</div>}
                  </td>
                  <td>{displayPhone(person.phone)}</td>
                  <td>{person.reference}</td>
                  <td>
                    {donor && <span className={donor.donorStatus === "ATTENDED" ? "admin-badge admin-badge--green" : "admin-badge admin-badge--red"}>Donor · {DONOR_STATUS_LABELS[donor.donorStatus]}</span>}
                    {outcome && outcome !== "NOT_SCREENED" && (
                      <span className={outcome === "DONATED" ? "admin-badge admin-badge--green" : outcome === "PASSED" ? "admin-badge admin-badge--navy" : "admin-badge admin-badge--red"}>{OUTCOME_BADGES[outcome]}</span>
                    )}
                    {volunteering && <span className="admin-badge admin-badge--navy">Volunteer</span>}
                    {person.participations.some((p) => p.isPatient) && <span className="admin-badge admin-badge--navy">Patient</span>}
                    {[...new Set(person.gifts.map((g) => g.category))].map((category) => (
                      <span className="admin-badge admin-badge--amber" key={category}>
                        {GIFT_LABELS[category]}
                      </span>
                    ))}
                    {person.participations.some((p) => p.isWalkIn) && <span className="admin-badge">Walk-in</span>}
                  </td>
                  <td>{person.bloodGroup ?? <span className="admin-table__muted">Not sure</span>}</td>
                  <td>{formatDateCompact(person.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="admin-pager">
          {page > 1 ? <Link className="admin-button" href={pageLink(page - 1)}>Previous</Link> : <span />}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages ? <Link className="admin-button" href={pageLink(page + 1)}>Next</Link> : <span />}
        </div>
      )}
    </>
  );
}
