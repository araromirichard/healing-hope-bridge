import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Outreaches" };

const BADGE = { DRAFT: "admin-badge admin-badge--amber", PUBLISHED: "admin-badge admin-badge--green", COMPLETED: "admin-badge admin-badge--navy" } as const;

export default async function OutreachesPage() {
  await requireViewer("outreaches");
  const outreaches = await db.outreach.findMany({ orderBy: { startsAt: "desc" }, include: { _count: { select: { participations: true, gifts: true } } } });
  const now = new Date();

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Outreaches</h1>
          <p className="admin-head__sub">The soonest published outreach that has not ended is featured on the home page.</p>
        </div>
        <CanEdit area="outreaches">
          <Link className="admin-button admin-button--primary" href="/admin/outreaches/new">
            New outreach
          </Link>
        </CanEdit>
      </header>
      <div className="admin-table__wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Outreach</th>
              <th>Date</th>
              <th>Status</th>
              <th>Signed up</th>
              <th>Gifts</th>
            </tr>
          </thead>
          <tbody>
            {outreaches.length === 0 && (
              <tr>
                <td className="admin-table__empty" colSpan={5}>
                  No outreaches yet.
                </td>
              </tr>
            )}
            {outreaches.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link className="admin-table__strong" href={`/admin/outreaches/${o.id}`}>
                    {o.title}
                  </Link>
                  <div className="admin-table__muted">/outreaches/{o.slug}</div>
                </td>
                <td>
                  {formatDate(o.startsAt)}
                  {o.endsAt < now && <div className="admin-table__muted">Past</div>}
                </td>
                <td>
                  <span className={BADGE[o.status]}>{o.status.toLowerCase()}</span>
                </td>
                <td>{o._count.participations}</td>
                <td>{o._count.gifts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
