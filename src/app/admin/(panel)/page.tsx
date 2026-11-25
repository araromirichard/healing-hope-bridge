import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { GIFT_LABELS, pickOutreach } from "@/lib/admin";
import { hasRole, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateCompact } from "@/lib/format";
import { TIME_ZONE } from "@/lib/site";

function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, count]) => count));
  if (rows.length === 0) return <p className="admin-table__muted">Nothing yet.</p>;
  return (
    <div className="admin-bars">
      {rows.map(([label, count]) => (
        <div className="admin-bars__row" key={label}>
          <span className="admin-bars__label">{label}</span>
          <span className="admin-bars__track">
            <span className="admin-bars__fill" style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className="admin-bars__count">{count}</span>
        </div>
      ))}
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ outreach?: string; denied?: string }> }) {
  const admin = await requireAdmin("DESK");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);

  const [people, volunteersOnRecord, subscribers, openEnquiries] = await Promise.all([
    db.person.count(),
    db.volunteer.count(),
    db.subscriber.count({ where: { unsubscribedAt: null } }),
    db.enquiry.count({ where: { status: "NEW" } }),
  ]);

  const outreachId = selected?.id;
  const [participations, gifts] = outreachId
    ? await Promise.all([
        db.participation.findMany({ where: { outreachId }, include: { person: { select: { bloodGroup: true } }, assignedTeam: true } }),
        db.gift.findMany({ where: { outreachId } }),
      ])
    : [[], []];

  const donors = participations.filter((p) => p.isDonor);
  const volunteers = participations.filter((p) => p.isVolunteer);
  const count = <T,>(items: T[], key: (item: T) => string) => {
    const tally = new Map<string, number>();
    for (const item of items) tally.set(key(item), (tally.get(key(item)) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1]);
  };

  // Sign-ups per day for the last fortnight, in Lagos time.
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
  const since = Date.now() - 13 * 86400000;
  const perDay = new Map<string, number>();
  for (let t = since; t <= Date.now(); t += 86400000) perDay.set(day.format(t), 0);
  for (const p of participations) {
    const key = day.format(p.createdAt);
    if (perDay.has(key)) perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Dashboard</h1>
          {selected && (
            <p className="admin-head__sub">
              {selected.title} · {formatDate(selected.startsAt)}
            </p>
          )}
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} />
      </header>

      {params.denied && <p className="notice">Your login does not have access to that page. Ask an Owner if you need it.</p>}

      {!selected ? (
        <p className="notice notice--info">No outreach has been set up yet.</p>
      ) : (
        <>
          <div className="admin-stats">
            <div className="admin-stats__tile admin-stats__tile--accent">
              <span className="admin-stats__value">{donors.length}</span>
              <span className="admin-stats__label">Blood donors pledged</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{donors.filter((p) => p.firstTimeDonor).length}</span>
              <span className="admin-stats__label">First-time donors</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{volunteers.length}</span>
              <span className="admin-stats__label">Volunteers</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{participations.filter((p) => p.checkedInAt).length}</span>
              <span className="admin-stats__label">Checked in</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{donors.filter((p) => p.donorStatus === "ATTENDED").length}</span>
              <span className="admin-stats__label">Donors arrived</span>
            </div>
            <div className="admin-stats__tile">
              <span className="admin-stats__value">{participations.filter((p) => p.isWalkIn).length}</span>
              <span className="admin-stats__label">Walk-ins</span>
            </div>
          </div>

          <div className="admin-grid">
            <section className="admin-card">
              <h2 className="admin-card__title">Donors by blood group</h2>
              <Bars rows={count(donors, (p) => p.person.bloodGroup ?? "Not sure")} />
            </section>
            <section className="admin-card">
              <h2 className="admin-card__title">Volunteers by team</h2>
              <Bars rows={count(volunteers, (p) => p.assignedTeam?.name ?? "Not assigned")} />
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
              <Bars rows={[...perDay.entries()].map(([key, n]) => [formatDateCompact(new Date(`${key}T12:00:00+01:00`)).replace(/ \d{4}$/, ""), n])} />
            </section>
          </div>
        </>
      )}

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
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{subscribers}</span>
            <span className="admin-stats__label">Asked to stay in touch</span>
          </div>
          <div className="admin-stats__tile">
            <span className="admin-stats__value">{openEnquiries}</span>
            <span className="admin-stats__label">New enquiries</span>
          </div>
        </div>
        {hasRole(admin, "COORDINATOR") && (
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
