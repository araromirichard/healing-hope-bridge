import Link from "next/link";
import { Bars } from "@/components/admin/Bars";
import { InfoTip } from "@/components/admin/InfoTip";
import { KeyFigures } from "@/components/admin/KeyFigures";
import { LiveRefresh } from "@/components/admin/LiveRefresh";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { GIFT_LABELS, donationOutcome, pickOutreach, signUpsByDay } from "@/lib/admin";
import { wasThere } from "@/lib/attendance";
import { can, canView, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateCompact, formatTime } from "@/lib/format";
import { keyFigures } from "@/lib/key-figures";
import { TIME_ZONE } from "@/lib/site";
import { saveDayFigures, saveTargets } from "./actions";
import { DAY_FIGURES } from "./day-figures";
import { PATIENT_SERVICES, PATIENT_SERVICE_LABELS } from "@/lib/validation";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ outreach?: string; denied?: string; figuresSaved?: string; figuresError?: string; figuresNote?: string; targetsSaved?: string; targetsError?: string }> }) {
  const admin = await requireViewer("dashboard");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);

  const [people, volunteersOnRecord, subscribers, openEnquiries, allRows, allStats] = await Promise.all([
    db.person.count(),
    db.volunteer.count(),
    db.subscriber.count({ where: { unsubscribedAt: null } }),
    db.enquiry.count({ where: { status: "NEW" } }),
    db.participation.findMany({
      select: { isDonor: true, isVolunteer: true, isPatient: true, donorStatus: true, screeningStatus: true, donationStatus: true, firstTimeDonor: true, person: { select: { age: true, ageRange: true } }, assignedTeam: { select: { name: true } } },
    }),
    db.impactStat.findMany({ select: { label: true, value: true } }),
  ]);

  const outreachId = selected?.id;
  const [participations, gifts, stats] = outreachId
    ? await Promise.all([
        db.participation.findMany({ where: { outreachId }, include: { person: { select: { bloodGroup: true, age: true, ageRange: true } }, assignedTeam: true } }),
        db.gift.findMany({ where: { outreachId } }),
        db.impactStat.findMany({ where: { outreachId } }),
      ])
    : [[], [], []];
  const figureOf = (label: string) => stats.find((s) => s.label.toLowerCase() === label.toLowerCase())?.value ?? null;
  const canEnterFigures = can(admin, "results");
  // The People list (or its CSV) of this outreach's donors, narrowed down.
  // Links into People and its CSVs carry personal details: only for logins with People access.
  const seesPeople = canView(admin, "people");
  const donorsLink = (filter: { status?: string; outcome?: string }, view: "list" | "export" = "list") =>
    !seesPeople ? undefined : `/admin/people${view === "export" ? "/export" : ""}?${new URLSearchParams({ outreach: outreachId ?? "all", type: "donor", ...filter })}`;

  const donors = participations.filter((p) => p.isDonor);
  const patients = participations.filter((p) => p.isPatient);
  const arrived = donors.filter((p) => p.donorStatus === "ATTENDED");
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
  // On the day (or while it runs) the figures refresh themselves.
  const live = Boolean(selected && (today.format(selected.startsAt) === today.format(now) || (selected.startsAt <= now && selected.endsAt >= now)));
  const count = <T,>(items: T[], key: (item: T) => string) => {
    const tally = new Map<string, number>();
    for (const item of items) tally.set(key(item), (tally.get(key(item)) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1]);
  };

  // When people signed up, not when their record was entered: imported
  // sign-ups keep the date they first registered.
  const perDay = signUpsByDay(participations.map((p) => p.registeredAt ?? p.createdAt), now);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Dashboard</h1>
          {selected && (
            <p className="admin-head__sub">
              {selected.title} · {formatDate(selected.startsAt)} · {live ? "Live, updates every 30 seconds" : "Updated"} {formatTime(now)}
            </p>
          )}
          {live && <LiveRefresh seconds={30} />}
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} />
      </header>

      {params.denied && <p className="notice">Your login does not have access to that page. Ask the super admin if you need it.</p>}

      {!selected ? (
        <p className="notice notice--info">No outreach has been set up yet.</p>
      ) : (
        <>
          <KeyFigures title="Key figures for this outreach" id="key-figures" figures={keyFigures(participations, stats, [selected])}>
            {canEnterFigures && (
              <>
              {params.targetsSaved && <p className="notice notice--success">Targets saved.</p>}
              {params.targetsError && <p className="notice">{params.targetsError}</p>}
              <form className="admin-form" action={saveTargets}>
                <input type="hidden" name="outreachId" value={selected.id} />
                <div className="field field--half">
                  <label className="field__label" htmlFor="target-visitors">
                    Target visitors
                  </label>
                  <input className="field__input" id="target-visitors" name="targetVisitors" inputMode="numeric" defaultValue={selected.targetVisitors ?? ""} autoComplete="off" />
                </div>
                <div className="field field--half">
                  <label className="field__label" htmlFor="target-donors">
                    Target blood donors (minimum)
                  </label>
                  <input className="field__input" id="target-donors" name="targetDonors" inputMode="numeric" defaultValue={selected.targetDonors ?? ""} autoComplete="off" />
                </div>
                <div className="admin-form__actions">
                  <button className="admin-button admin-button--primary" type="submit">
                    Save targets
                  </button>
                </div>
              </form>
              </>
            )}
          </KeyFigures>

          <div className="admin-stats">
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{participations.filter(wasThere).length}</span>
              <span className="admin-stats__label">People who came, in any role</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{arrived.length}</span>
              <span className="admin-stats__label">Donors who arrived to donate</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{participations.filter((p) => p.isWalkIn).length}</span>
              <span className="admin-stats__label">Walk-ins</span>
            </div>
          </div>

          <section className="admin-card" id="figures">
            <h2 className="admin-card__title">Services on the day</h2>
            {params.figuresSaved && <p className="notice notice--success">Saved: {params.figuresSaved}.</p>}
            {params.figuresError && <p className="notice">{params.figuresError}</p>}
            {params.figuresNote && <p className="notice notice--info">{params.figuresNote}</p>}
            <div className="admin-stats">
              {DAY_FIGURES.map((label) => (
                <div className="admin-stats__tile" key={label}>
                  <span className="admin-stats__value">{figureOf(label) ?? "–"}</span>
                  <span className="admin-stats__label">{label}</span>
                </div>
              ))}
            </div>
            {canEnterFigures && (
              <form className="admin-form" action={saveDayFigures}>
                <input type="hidden" name="outreachId" value={selected.id} />
                {DAY_FIGURES.map((label, i) => (
                  <div className="field field--half" key={label}>
                    <label className="field__label" htmlFor={`figure-${i}`}>
                      {label}
                    </label>
                    <input className="field__input" id={`figure-${i}`} name={`figure.${i}`} inputMode="numeric" pattern="[0-9, ]*" defaultValue={figureOf(label) ?? ""} autoComplete="off" />
                    <input type="hidden" name={`orig.${i}`} value={figureOf(label) ?? ""} />
                  </div>
                ))}
                <p className="admin-card__hint">Enter the running total; update it as the day goes on. Only the boxes you change are saved. These are also this outreach’s headline figures on the Results page, and show on the site once the outreach is over.</p>
                <div className="admin-form__actions">
                  <button className="admin-button admin-button--primary" type="submit">
                    Save figures
                  </button>
                </div>
              </form>
            )}
          </section>

          <div className="admin-grid">
            <section className="admin-card">
              <h2 className="admin-card__title">Blood donation, on the day</h2>
              {seesPeople && <p className="admin-card__hint">Each figure opens the list of those donors.</p>}
              <Bars
                rows={[
                  ["Pledged", donors.length, donorsLink({})],
                  ["Arrived", arrived.length, donorsLink({ status: "ATTENDED" })],
                  ["Not screened yet", arrived.filter((p) => donationOutcome(p) === "NOT_SCREENED").length, donorsLink({ outcome: "NOT_SCREENED" })],
                  ["Deferred", arrived.filter((p) => donationOutcome(p) === "DEFERRED").length, donorsLink({ outcome: "DEFERRED" })],
                  ["Passed, not donated yet", arrived.filter((p) => donationOutcome(p) === "PASSED").length, donorsLink({ outcome: "PASSED" })],
                  ["Donated", arrived.filter((p) => donationOutcome(p) === "DONATED").length, donorsLink({ outcome: "DONATED" })],
                  ["Did not complete", arrived.filter((p) => donationOutcome(p) === "NOT_COMPLETED").length, donorsLink({ outcome: "NOT_COMPLETED" })],
                  ["Package collected", arrived.filter((p) => p.packageCollectedAt).length],
                  ["No-show", donors.filter((p) => p.donorStatus === "NO_SHOW").length, donorsLink({ status: "NO_SHOW" })],
                ]}
              />
              {seesPeople && (
              <p className="admin-button__group admin-button__group--after">
                  <a className="admin-button" href={donorsLink({ outcome: "DONATED" }, "export")!}>
                    Donated (CSV)
                  </a>
                  <a className="admin-button" href={donorsLink({ outcome: "DEFERRED" }, "export")!}>
                    Deferred (CSV)
                  </a>
                  <a className="admin-button" href={`/admin/people/donor-list?outreach=${selected.id}`}>
                    Hospital donor list (CSV)
                  </a>
                </p>
              )}
            </section>
            <section className="admin-card">
              <h2 className="admin-card__title">Patients</h2>
              <Bars
                rows={[
                  ...PATIENT_SERVICES.map((service): [string, number] => [PATIENT_SERVICE_LABELS[service], patients.filter((p) => p.patientServices.includes(service)).length]),
                  ["Both", patients.filter((p) => PATIENT_SERVICES.every((s) => p.patientServices.includes(s))).length],
                ]}
              />
            </section>
          </div>

          <div className="admin-grid">
            <section className="admin-card">
              <h2 className="admin-card__title">Donors by blood group</h2>
              <Bars rows={count(donors, (p) => p.person.bloodGroup ?? "Not sure")} />
            </section>
            <section className="admin-card">
              <h2 className="admin-card__title">Gifts</h2>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Pledged</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {(["FOOD", "CLOTHES", "CASH"] as const).map((category) => {
                    const of = gifts.filter((g) => g.category === category);
                    return (
                      <tr key={category}>
                        <td className="admin-table__strong">{GIFT_LABELS[category]}</td>
                        <td>{of.length}</td>
                        <td>{of.filter((g) => g.status === "RECEIVED").length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
            <section className="admin-card">
              <h2 className="admin-card__title">Sign-ups, last 14 days</h2>
              <Bars rows={perDay.map(([key, n]) => [formatDateCompact(new Date(`${key}T12:00:00+01:00`)).replace(/ \d{4}$/, ""), n])} />
            </section>
          </div>
        </>
      )}

      <KeyFigures title="Key figures across all outreaches" id="all-figures" figures={keyFigures(allRows, allStats, outreaches)} />

      <section className="admin-card">
        <h2 className="admin-card__title">The programme, across all outreaches</h2>
        <div className="admin-stats">
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{outreaches.length}</span>
            <span className="admin-stats__label">Outreaches</span>
          </div>
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{people}</span>
            <span className="admin-stats__label">People on record</span>
          </div>
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{volunteersOnRecord}</span>
            <span className="admin-stats__label">Standing volunteers</span>
          </div>
          <div className="admin-stats__tile admin-stats__tile--tip">
            <span className="admin-stats__value">{subscribers}</span>
            <span className="admin-stats__label">
              Stay in{" "}
              <span className="admin-stats__label-end">
                touch{" "}
                <InfoTip label="What stay in touch means">People who left only a phone number or email on the Stay in touch page. Those who agreed to be contacted when they signed up are not counted here.</InfoTip>
              </span>
            </span>
          </div>
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{openEnquiries}</span>
            <span className="admin-stats__label">New enquiries</span>
          </div>
        </div>
        {canView(admin, "people") && (
          <p>
            <Link className="admin-button" href="/admin/people">
              See everyone
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
