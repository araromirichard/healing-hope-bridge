import { AGE_RANGE_LABELS, AGE_RANGES, OLD_AGE_RANGES, type AgeRange, BLOOD_GROUPS, GENOTYPES, PATIENT_SERVICE_LABELS, type PatientService, SEX_LABELS, SEXES, type Sex, joinName } from "@/lib/validation";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DONATION_LABELS, DONOR_STATUS_LABELS, GIFT_LABELS, SCREENING_LABELS, personInclude } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { can, requireAdmin, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime, formatNumber } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { updatePerson } from "./actions";

export const metadata = { title: "Person" };

/** Deletes a person and everything tied to them, on their request. Owners only. */
async function deletePerson(form: FormData) {
  "use server";
  const admin = await requireAdmin("owner");
  const id = String(form.get("id") ?? "");
  const person = await db.person.findUnique({ where: { id } });
  if (!person) redirect("/admin/people");
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== person.reference) {
    redirect(`/admin/people/${id}?error=${encodeURIComponent("Type the person’s reference exactly to confirm.")}`);
  }
  await db.$transaction([
    // Gifts are kept as anonymous counts; everything else goes with the person.
    db.gift.updateMany({ where: { personId: id }, data: { personId: null } }),
    db.messageLog.deleteMany({ where: { personId: id } }),
    db.person.delete({ where: { id } }),
  ]);
  // The log records that a deletion happened, not whose details they were.
  await audit(admin.id, "person-deleted", "Person", id);
  redirect("/admin/people?outreach=all");
}

export default async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string; note?: string }> }) {
  const admin = await requireViewer("people");
  const { id } = await params;
  const { error, saved, note } = await searchParams;
  const person = await db.person.findUnique({ where: { id }, include: personInclude() });
  if (!person) notFound();
  const owner = can(admin, "owner");
  const teams = owner && person.volunteer ? await db.volunteerTeam.findMany({ orderBy: { order: "asc" } }) : [];
  const nameInParts = Boolean(person.firstName && person.lastName);

  // Each field carries the value it had when the form opened, so saving
  // writes only what was changed (a partial update).
  const text = (name: string, label: string, value: string | null | undefined, extra: { type?: string; optional?: boolean; inputMode?: "email" | "tel" | "numeric" } = {}) => (
    <div className="field field--half" key={name}>
      <label className="field__label" htmlFor={`edit-${name}`}>
        {label} {extra.optional !== false && <span className="field__optional">(optional)</span>}
      </label>
      <input className="field__input" id={`edit-${name}`} name={name} type={extra.type ?? "text"} inputMode={extra.inputMode} defaultValue={value ?? ""} autoComplete="off" />
      <input type="hidden" name={`orig.${name}`} value={value ?? ""} />
    </div>
  );
  const choice = (name: string, label: string, value: string | null | undefined, options: readonly (readonly [string, string])[]) => (
    <div className="field field--half" key={name}>
      <label className="field__label" htmlFor={`edit-${name}`}>
        {label}
      </label>
      <select className="field__input" id={`edit-${name}`} name={name} defaultValue={value ?? ""}>
        <option value="">Not given</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <input type="hidden" name={`orig.${name}`} value={value ?? ""} />
    </div>
  );
  // An unticked box sends nothing, so a hidden "0" follows it; the first value wins.
  const tick = (name: string, label: string, on: boolean) => (
    <label className="field__check" key={name}>
      <input type="checkbox" name={name} value="1" defaultChecked={on} />
      <input type="hidden" name={name} value="0" />
      <input type="hidden" name={`orig.${name}`} value={on ? "1" : "0"} />
      <span>{label}</span>
    </label>
  );

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">{person.fullName}</h1>
          <p className="admin-head__sub">
            <Link href="/admin/people">People</Link> · {person.reference}
          </p>
        </div>
      </header>
      {error && <p className="notice">{error}</p>}
      {saved && <p className="notice notice--success">{saved}</p>}
      {note && <p className="notice notice--info">{note}</p>}

      <section className="admin-card">
        <h2 className="admin-card__title">Details</h2>
        <table className="admin-table">
          <tbody>
            {person.firstName && person.lastName && (
              <tr>
                <td className="admin-table__strong">Name</td>
                <td>
                  First: {person.firstName}
                  {person.middleName && ` · Middle: ${person.middleName}`} · Last: {person.lastName}
                  {joinName(person.firstName, person.middleName, person.lastName) !== person.fullName && <div className="admin-table__muted">Since updated to {person.fullName}</div>}
                </td>
              </tr>
            )}
            <tr>
              <td className="admin-table__strong">Phone</td>
              <td>
                {person.phone ? <a href={`tel:${person.phone}`}>{displayPhone(person.phone)}</a> : <span className="admin-table__muted">Not given</span>}
              </td>
            </tr>
            <tr>
              <td className="admin-table__strong">Email</td>
              <td>{person.email ? <a href={`mailto:${person.email}`}>{person.email}</a> : <span className="admin-table__muted">Not given</span>}</td>
            </tr>
            {person.address && (
              <tr>
                <td className="admin-table__strong">Address</td>
                <td>{person.address}</td>
              </tr>
            )}
            <tr>
              <td className="admin-table__strong">Blood group</td>
              <td>{person.bloodGroup ?? <span className="admin-table__muted">Not sure</span>}</td>
            </tr>
            <tr>
              <td className="admin-table__strong">Sex</td>
              <td>{person.sex ? SEX_LABELS[person.sex as Sex] : <span className="admin-table__muted">Not given</span>}</td>
            </tr>
            <tr>
              <td className="admin-table__strong">Age</td>
              <td>
                {person.age ?? (person.ageRange ? (AGE_RANGE_LABELS[person.ageRange as AgeRange] ?? person.ageRange) : <span className="admin-table__muted">Not given</span>)}
              </td>
            </tr>
            <tr>
              <td className="admin-table__strong">Genotype</td>
              <td>{person.genotype ?? <span className="admin-table__muted">Not known</span>}</td>
            </tr>
            <tr>
              <td className="admin-table__strong">Consent given</td>
              <td>{formatDateTime(person.consentAt)}</td>
            </tr>
            <tr>
              <td className="admin-table__strong">Future outreaches</td>
              <td>{person.futureContact ? "Asked to be told" : "Do not contact about future outreaches"}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {person.volunteer && (
        <section className="admin-card">
          <h2 className="admin-card__title">Volunteer</h2>
          <p>
            Prefers: {person.volunteer.preferredTeam?.name ?? "wherever needed"}
            {person.volunteer.isHealthProfessional && ` · Health professional${person.volunteer.profession ? ` (${person.volunteer.profession})` : ""}`}
          </p>
          {person.volunteer.note && <p className="admin-table__muted">{person.volunteer.note}</p>}
        </section>
      )}

      {owner && (
        <section className="admin-card" id="edit">
          <h2 className="admin-card__title">Correct details</h2>
          <p className="admin-card__hint">Change only what is wrong. Saving updates just the fields you changed and leaves everything else as it is.</p>
          <form className="admin-form" action={updatePerson}>
            <input type="hidden" name="id" value={person.id} />
            {nameInParts ? (
              <>
                {text("firstName", "First name", person.firstName, { optional: false })}
                {text("middleName", "Middle name", person.middleName)}
                {text("lastName", "Last name", person.lastName, { optional: false })}
              </>
            ) : (
              text("fullName", "Full name", person.fullName, { optional: false })
            )}
            {text("email", "Email", person.email, { type: "email", inputMode: "email" })}
            {text("phone", "Phone number", person.phone ? displayPhone(person.phone) : "", { type: "tel", inputMode: "tel" })}
            {text("address", "Address", person.address)}
            {choice("sex", "Sex", person.sex, SEXES.map((s) => [s, SEX_LABELS[s]] as const))}
            {text("age", "Age", person.age === null ? "" : String(person.age), { inputMode: "numeric" })}
            {choice("ageRange", "Age range", person.ageRange, [...AGE_RANGES, ...OLD_AGE_RANGES.filter((r) => r === person.ageRange)].map((r) => [r, AGE_RANGE_LABELS[r]] as const))}
            {choice("bloodGroup", "Blood group", person.bloodGroup, BLOOD_GROUPS.map((b) => [b, b] as const))}
            {choice("genotype", "Genotype", person.genotype, GENOTYPES.map((g) => [g, g] as const))}
            {person.volunteer && (
              <>
                {choice("preferredTeamId", "Volunteer station", person.volunteer.preferredTeamId, teams.map((t) => [t.id, t.name] as const))}
                {text("profession", "Health field", person.volunteer.profession)}
              </>
            )}
            <div className="field">
              {tick("futureContact", "Agreed to hear about future outreaches", person.futureContact)}
              {person.volunteer && tick("isHealthProfessional", "Health professional", person.volunteer.isHealthProfessional)}
            </div>
            <div className="admin-form__actions">
              <button className="admin-button admin-button--primary" type="submit">
                Save changes
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="admin-card">
        <h2 className="admin-card__title">Outreaches</h2>
        {person.participations.length === 0 ? (
          <p className="admin-table__muted">Not signed up for an outreach.</p>
        ) : (
          <table className="admin-table admin-table--stack">
            <thead>
              <tr>
                <th>Outreach</th>
                <th>Part</th>
                <th>Checked in</th>
              </tr>
            </thead>
            <tbody>
              {person.participations.map((p) => (
                <tr key={p.id}>
                  <td className="admin-table__strong">{p.outreach.title}</td>
                  <td>
                    {p.isDonor && <span className="admin-badge admin-badge--red">Donor · {DONOR_STATUS_LABELS[p.donorStatus]}</span>}
                    {p.isVolunteer && <span className="admin-badge admin-badge--navy">Volunteer{p.assignedTeam ? ` · ${p.assignedTeam.name}` : ""}</span>}
                    {p.isPatient && (
                      <span className="admin-badge admin-badge--navy">
                        Patient · {p.patientServices.map((s) => PATIENT_SERVICE_LABELS[s as PatientService] ?? s).join(", ")}
                      </span>
                    )}
                    {p.isWalkIn && <span className="admin-badge">Walk-in</span>}
                    {p.isDonor && p.donorStatus === "ATTENDED" && (
                      <div className="admin-table__muted">
                        Screening: {SCREENING_LABELS[p.screeningStatus]} · Donation: {DONATION_LABELS[p.donationStatus]} · Package: {p.packageCollectedAt ? `Collected ${formatDateTime(p.packageCollectedAt)}` : "Not collected"}
                      </div>
                    )}
                  </td>
                  <td data-label="Checked in">{p.checkedInAt ? formatDateTime(p.checkedInAt) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {person.gifts.length > 0 && (
        <section className="admin-card">
          <h2 className="admin-card__title">Gifts</h2>
          <table className="admin-table">
            <tbody>
              {person.gifts.map((g) => (
                <tr key={g.id}>
                  <td className="admin-table__strong">{GIFT_LABELS[g.category]}</td>
                  <td>
                    {g.amount ? `₦${formatNumber(g.amount)}` : ""}
                    {g.description}
                  </td>
                  <td>{g.status === "RECEIVED" ? <span className="admin-badge admin-badge--green">Received</span> : <span className="admin-badge admin-badge--amber">Pledged</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {can(admin, "owner") && (
        <section className="admin-card">
          <h2 className="admin-card__title">Delete this person</h2>
          <p className="admin-card__hint">
            Use this when someone asks for their details to be removed. Their record, sign-ups and messages are deleted; gifts stay as anonymous counts.
            This cannot be undone.
          </p>
          <form className="admin-form admin-form--inline" action={deletePerson}>
            <input type="hidden" name="id" value={person.id} />
            <div className="field">
              <label className="field__label" htmlFor="confirm">
                Type {person.reference} to confirm
              </label>
              <input className="field__input" id="confirm" name="confirm" autoComplete="off" required />
            </div>
            <button className="admin-button admin-button--danger" type="submit">
              Delete person
            </button>
          </form>
        </section>
      )}
    </>
  );
}
