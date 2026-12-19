import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import { DONATION_LABELS, DONOR_STATUS_LABELS, SCREENING_LABELS, peopleWhere, pickOutreach } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { WalkInForm } from "./WalkInForm";
import { checkIn, setDonorDay, setDonorStatus, setServed } from "./actions";

export const metadata = { title: "Check-in" };

const SIZE = 30;

const OUTCOMES = ["NO_SHOW"] as const;

/** The buttons for an arrived donor's day. Pressing one that is on turns it back off. */
const DAY_STEPS = [
  { step: "screening", value: "PASSED", off: "NOT_SCREENED", label: "Screening passed" },
  { step: "screening", value: "DEFERRED", off: "NOT_SCREENED", label: "Deferred" },
  { step: "donation", value: "DONATED", off: "NOT_STARTED", label: "Donated" },
  { step: "donation", value: "NOT_COMPLETED", off: "NOT_STARTED", label: "Donation not completed" },
  { step: "package", value: "1", off: "0", label: "Package collected" },
] as const;

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ outreach?: string; q?: string; denied?: string; page?: string }> }) {
  await requireAdmin("checkIn");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);
  const q = (params.q ?? "").slice(0, 100);

  if (!selected) {
    return (
      <>
        <header className="admin-head">
          <h1 className="admin-head__title">Check-in</h1>
        </header>
        <p className="notice notice--info">No outreach has been set up yet.</p>
      </>
    );
  }

  const outreachId = selected.id;
  const listWhere = { outreachId, person: peopleWhere({ q }) };
  const matching = await db.participation.count({ where: listWhere });
  const paging = slice(pageFrom(params.page), matching, SIZE);
  const [participations, expected, arrived, donorsArrived] = await Promise.all([
    // Finds people by name, phone, reference or donor registration number.
    db.participation.findMany({
      where: listWhere,
      include: { person: true, assignedTeam: true },
      // Without a search, show who is still expected first.
      orderBy: q ? { person: { fullName: "asc" } } : [{ checkedInAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
      skip: paging.skip,
      take: paging.take,
    }),
    db.participation.count({ where: { outreachId } }),
    db.participation.count({ where: { outreachId, checkedInAt: { not: null } } }),
    db.participation.count({ where: { outreachId, isDonor: true, donorStatus: "ATTENDED" } }),
  ]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Check-in</h1>
          <p className="admin-head__sub">{selected.title}</p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} />
      </header>

      {params.denied && <p className="notice">Your login does not have access to that page. Ask the super admin if you need it.</p>}

      <div className="admin-stats">
        <div className="admin-stats__tile">
          <span className="admin-stats__value">{expected}</span>
          <span className="admin-stats__label">Signed up</span>
        </div>
        <div className="admin-stats__tile admin-stats__tile--accent">
          <span className="admin-stats__value">{arrived}</span>
          <span className="admin-stats__label">Checked in</span>
        </div>
        <div className="admin-stats__tile">
          <span className="admin-stats__value">{donorsArrived}</span>
          <span className="admin-stats__label">Donors arrived</span>
        </div>
      </div>

      <form className="admin-filters" method="get">
        <input type="hidden" name="outreach" value={outreachId} />
        <div className="field field--grow">
          <label className="field__label" htmlFor="q">
            Find someone
          </label>
          <input className="field__input" id="q" name="q" type="search" placeholder="Name, phone or reference" defaultValue={q} autoFocus />
        </div>
        <button className="admin-button admin-button--primary" type="submit">
          Search
        </button>
      </form>

      <div className="checkin__list">
        {participations.length === 0 && <p className="notice notice--info">{q ? "No one matches. Add them as a walk-in below." : "No one has signed up for this outreach yet."}</p>}
        {participations.map((p) => (
          <article className="checkin__person" key={p.id}>
            <div>
              <span className="checkin__name">{p.person.fullName}</span>{" "}
              {p.isDonor && <span className={p.donorStatus === "ATTENDED" ? "admin-badge admin-badge--green" : "admin-badge admin-badge--red"}>Donor · {DONOR_STATUS_LABELS[p.donorStatus]}</span>}
              {p.isVolunteer && <span className="admin-badge admin-badge--navy">Volunteer{p.assignedTeam ? ` · ${p.assignedTeam.name}` : ""}</span>}
              {p.isPatient && <span className="admin-badge admin-badge--navy">Patient</span>}
              {p.isWalkIn && <span className="admin-badge">Walk-in</span>}
              <div className="checkin__meta">
                {p.person.phone ? `${displayPhone(p.person.phone)} · ` : ""}
                {p.person.reference}
                {p.donorNumber && ` · Donor no. ${p.donorNumber}`}
                {p.isDonor && ` · Blood group: ${p.person.bloodGroup ?? "not sure"}`}
                {p.checkedInAt && ` · Arrived ${formatTime(p.checkedInAt)}`}
              </div>
              {p.isDonor && p.donorStatus === "ATTENDED" && (
                <div className="checkin__meta">
                  Screening: {SCREENING_LABELS[p.screeningStatus]} · Donation: {DONATION_LABELS[p.donationStatus]} · Package: {p.packageCollectedAt ? `Collected ${formatTime(p.packageCollectedAt)}` : "Not collected"}
                </div>
              )}
            </div>
            <div className="admin-button__group checkin__actions">
              <form action={checkIn}>
                <input type="hidden" name="participationId" value={p.id} />
                {p.checkedInAt && <input type="hidden" name="undo" value="1" />}
                <button className={p.checkedInAt ? "admin-button admin-button--on" : "admin-button admin-button--primary"} type="submit">
                  {p.checkedInAt ? "Checked in ✓ (undo)" : "Check in"}
                </button>
              </form>
              {p.isDonor &&
                OUTCOMES.map((status) => (
                  <form action={setDonorStatus} key={status}>
                    <input type="hidden" name="participationId" value={p.id} />
                    <input type="hidden" name="status" value={p.donorStatus === status ? "PLEDGED" : status} />
                    <button className={p.donorStatus === status ? "admin-button admin-button--on" : "admin-button"} type="submit">
                      {DONOR_STATUS_LABELS[status]}
                      {p.donorStatus === status ? " ✓" : ""}
                    </button>
                  </form>
                ))}
              {p.isDonor &&
                p.donorStatus === "ATTENDED" &&
                DAY_STEPS.map(({ step, value, off, label }) => {
                  const on = step === "screening" ? p.screeningStatus === value : step === "donation" ? p.donationStatus === value : Boolean(p.packageCollectedAt);
                  return (
                    <form action={setDonorDay} key={`${step}-${value}`}>
                      <input type="hidden" name="participationId" value={p.id} />
                      <input type="hidden" name="step" value={step} />
                      <input type="hidden" name="value" value={on ? off : value} />
                      <button className={on ? "admin-button admin-button--on" : "admin-button"} type="submit">
                        {label}
                        {on ? " ✓" : ""}
                      </button>
                    </form>
                  );
                })}
              {p.isVolunteer && (
                <form action={setServed}>
                  <input type="hidden" name="participationId" value={p.id} />
                  <input type="hidden" name="served" value={p.served ? "0" : "1"} />
                  <button className={p.served ? "admin-button admin-button--on" : "admin-button"} type="submit">
                    {p.served ? "Served ✓" : "Mark served"}
                  </button>
                </form>
              )}
            </div>
          </article>
        ))}
      </div>

      <Pager path="/admin/check-in" params={params} page={paging.page} total={matching} size={SIZE} />

      <section className="admin-card checkin__walkin">
        <h2 className="admin-card__title">Add a walk-in</h2>
        <p className="admin-card__hint">For someone who came without signing up. If their phone number is already on record, their existing details are used.</p>
        <WalkInForm outreachId={outreachId} />
      </section>
    </>
  );
}
