import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { findDuplicatePairs } from "@/lib/duplicates";
import { formatDateCompact } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { keepSeparate, mergeDuplicate, undoKeepSeparate } from "./actions";

export const metadata = { title: "Possible duplicates" };

export default async function DuplicatesPage({ searchParams }: { searchParams: Promise<{ merged?: string; person?: string; separate?: string; error?: string }> }) {
  await requireViewer("owner");
  const params = await searchParams;
  const [people, decisions] = await Promise.all([
    db.person.findMany({
      include: {
        participations: { include: { outreach: { select: { title: true } } } },
        volunteer: { include: { preferredTeam: true } },
        _count: { select: { gifts: true } },
      },
    }),
    db.duplicateDecision.findMany({ include: { personA: { select: { fullName: true, reference: true } }, personB: { select: { fullName: true, reference: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const pairs = findDuplicatePairs(people, decisions);
  const byId = new Map(people.map((p) => [p.id, p]));
  const likely = pairs.filter((p) => p.confidence === "likely").length;

  const parts = (p: (typeof people)[number]) =>
    p.participations
      .map((x) => `${x.outreach.title}: ${[x.isDonor && `donor${x.donorNumber ? ` ${x.donorNumber}` : ""}`, x.isVolunteer && "volunteer", x.isPatient && "patient", x.checkedInAt && "checked in"].filter(Boolean).join(", ") || "signed up"}`)
      .join(" · ");

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Possible duplicates</h1>
          <p className="admin-head__sub">
            {pairs.length === 0 ? "No possible duplicates." : `${pairs.length} to review · ${likely} very likely the same person`}
          </p>
        </div>
      </header>

      {params.error && <p className="notice">{params.error}</p>}
      {params.merged && (
        <p className="notice notice--success">
          {params.merged} {params.person && <Link href={`/admin/people/${params.person}`}>Open the record</Link>}
        </p>
      )}
      {params.separate && <p className="notice notice--success">Kept as separate people. They will not be suggested again.</p>}

      <p className="admin-card__hint">
        Records are compared by email, name (in any order, or one inside the other) and phone numbers a digit apart. Nothing is merged until you choose. Merging keeps the record you pick, fills its gaps from the other, moves every sign-up, gift and message across, and deletes the other record.
      </p>

      {pairs.map(({ a, b, confidence, reasons }) => {
        const records = [byId.get(a)!, byId.get(b)!];
        // The record with more on it is suggested to keep.
        const score = (p: (typeof people)[number]) => p.participations.length + (p.phone ? 1 : 0) + (p.email ? 1 : 0);
        const suggested = score(records[1]) > score(records[0]) ? 1 : 0;
        return (
          <section className="admin-card duplicate" key={`${a}-${b}`} data-pair={`${records[0].reference}-${records[1].reference}`}>
            <h2 className="admin-card__title">
              <span className={confidence === "likely" ? "admin-badge admin-badge--red" : "admin-badge admin-badge--amber"}>{confidence === "likely" ? "Very likely the same" : "Check"}</span> {reasons.join(" · ")}
            </h2>
            <CanEdit area="owner" locked>
              <form action={mergeDuplicate}>
                <input type="hidden" name="a" value={a} />
                <input type="hidden" name="b" value={b} />
                <div className="admin-table__wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Keep</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>Taking part</th>
                        <th>Added</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((p, i) => (
                        <tr key={p.id}>
                          <td>
                            <input type="radio" name="keep" value={p.id} aria-label={`Keep ${p.fullName} (${p.reference})`} defaultChecked={i === suggested} />
                          </td>
                          <td>
                            <Link className="admin-table__strong" href={`/admin/people/${p.id}`}>
                              {p.fullName}
                            </Link>
                            <div className="admin-table__muted">{p.reference}</div>
                          </td>
                          <td>{p.phone ? displayPhone(p.phone) : <span className="admin-table__muted">None</span>}</td>
                          <td>{p.email ?? <span className="admin-table__muted">None</span>}</td>
                          <td>
                            {parts(p) || <span className="admin-table__muted">No sign-ups</span>}
                            {p.volunteer && <div className="admin-table__muted">Volunteer{p.volunteer.preferredTeam ? ` · ${p.volunteer.preferredTeam.name}` : ""}</div>}
                            {p._count.gifts > 0 && <div className="admin-table__muted">{p._count.gifts} gift(s)</div>}
                          </td>
                          <td>{formatDateCompact(p.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="admin-button__group">
                  <button className="admin-button admin-button--primary" type="submit">
                    Merge into one
                  </button>
                  <button className="admin-button" type="submit" formAction={keepSeparate}>
                    Keep separate
                  </button>
                </p>
              </form>
            </CanEdit>
          </section>
        );
      })}

      {decisions.length > 0 && (
        <section className="admin-card">
          <h2 className="admin-card__title">Kept as separate people</h2>
          <ul className="admin-list">
            {decisions.map((d) => (
              <li key={d.id}>
                {d.personA.fullName} ({d.personA.reference}) and {d.personB.fullName} ({d.personB.reference}){" "}
                <CanEdit area="owner">
                  <form action={undoKeepSeparate} className="admin-form--inline">
                    <input type="hidden" name="id" value={d.id} />
                    <button className="admin-button" type="submit">
                      Review again
                    </button>
                  </form>
                </CanEdit>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
