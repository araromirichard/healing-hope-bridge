import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import { peopleWhere, pickOutreach } from "@/lib/admin";
import { canView, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { AGE_RANGE_LABELS, type AgeRange, PATIENT_SERVICE_LABELS, type PatientService, SEX_LABELS, type Sex } from "@/lib/validation";
import { PatientForm } from "./PatientForm";

export const metadata = { title: "Patients" };

const SIZE = 50;

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ outreach?: string; q?: string; denied?: string; page?: string }> }) {
  const admin = await requireViewer("patients");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);
  const q = (params.q ?? "").slice(0, 100);

  if (!selected) {
    return (
      <>
        <header className="admin-head">
          <h1 className="admin-head__title">Patients</h1>
        </header>
        <p className="notice notice--info">No outreach has been set up yet.</p>
      </>
    );
  }

  const outreachId = selected.id;
  const listWhere = { outreachId, isPatient: true, person: peopleWhere({ q }) };
  const matching = await db.participation.count({ where: listWhere });
  const paging = slice(pageFrom(params.page), matching, SIZE);
  const [patients, total, counselling, medical] = await Promise.all([
    db.participation.findMany({ where: listWhere, include: { person: true }, orderBy: { checkedInAt: "desc" }, skip: paging.skip, take: paging.take }),
    db.participation.count({ where: { outreachId, isPatient: true } }),
    db.participation.count({ where: { outreachId, isPatient: true, patientServices: { has: "COUNSELLING" } } }),
    db.participation.count({ where: { outreachId, isPatient: true, patientServices: { has: "MEDICAL" } } }),
  ]);
  const canOpen = canView(admin, "people");

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Patients</h1>
          <p className="admin-head__sub">{selected.title}</p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} />
      </header>

      {params.denied && <p className="notice">Your login does not have access to that page. Ask the super admin if you need it.</p>}

      <div className="admin-stats">
        <div className="admin-stats__tile admin-stats__tile--accent">
          <span className="admin-stats__value">{total}</span>
          <span className="admin-stats__label">Registered</span>
        </div>
        <div className="admin-stats__tile">
          <span className="admin-stats__value">{counselling}</span>
          <span className="admin-stats__label">Counselling</span>
        </div>
        <div className="admin-stats__tile">
          <span className="admin-stats__value">{medical}</span>
          <span className="admin-stats__label">Medical treatment</span>
        </div>
      </div>

      <CanEdit area="patients">
        <section className="admin-card">
          <h2 className="admin-card__title">Register a patient</h2>
          <p className="admin-card__hint">
            For someone who came for counselling or medical treatment. If their phone number is already on record, their record is updated with these details.
          </p>
          <PatientForm outreachId={outreachId} />
        </section>
      </CanEdit>

      <form className="admin-filters" method="get">
        <input type="hidden" name="outreach" value={outreachId} />
        <div className="field field--grow">
          <label className="field__label" htmlFor="q">
            Find a patient
          </label>
          <input className="field__input" id="q" name="q" type="search" placeholder="Name, phone or reference" defaultValue={q} />
        </div>
        <button className="admin-button admin-button--primary" type="submit">
          Search
        </button>
      </form>

      <div className="admin-table__wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Gender</th>
              <th>Age range</th>
              <th>Here for</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {patients.length === 0 && (
              <tr>
                <td className="admin-table__empty" colSpan={6}>
                  {q ? "No patient matches." : "No patients registered for this outreach yet."}
                </td>
              </tr>
            )}
            {patients.map(({ id, person, patientServices, checkedInAt }) => (
              <tr key={id}>
                <td>
                  {canOpen ? (
                    <Link className="admin-table__strong" href={`/admin/people/${person.id}`}>
                      {person.fullName}
                    </Link>
                  ) : (
                    <span className="admin-table__strong">{person.fullName}</span>
                  )}
                  <div className="admin-table__muted">
                    {person.reference}
                    {person.email && ` · ${person.email}`}
                  </div>
                </td>
                <td>{displayPhone(person.phone)}</td>
                <td>{person.sex ? SEX_LABELS[person.sex as Sex] : ""}</td>
                <td>{person.ageRange ? (AGE_RANGE_LABELS[person.ageRange as AgeRange] ?? person.ageRange) : (person.age ?? "")}</td>
                <td>
                  {patientServices.map((service) => (
                    <span className="admin-badge admin-badge--navy" key={service}>
                      {PATIENT_SERVICE_LABELS[service as PatientService] ?? service}
                    </span>
                  ))}
                </td>
                <td>{checkedInAt ? formatTime(checkedInAt) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager path="/admin/patients" params={params} page={paging.page} total={matching} size={SIZE} />
    </>
  );
}
