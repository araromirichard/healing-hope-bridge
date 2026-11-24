import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

export const metadata = { title: "Activity log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin("OWNER");
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [entries, messages] = await Promise.all([
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { adminUser: { select: { name: true } } } }),
    db.messageLog.findMany({
      where: q ? { OR: [{ recipient: { contains: q, mode: "insensitive" } }, { template: { contains: q, mode: "insensitive" } }] } : {},
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Activity log</h1>
          <p className="admin-head__sub">Who signed in, exported, edited or removed something. The latest 200 entries.</p>
        </div>
      </header>

      <div className="admin-table__wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>What</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>{formatDateTime(entry.createdAt)}</td>
                <td>{entry.adminUser?.name ?? <span className="admin-table__muted">Not signed in</span>}</td>
                <td className="admin-table__strong">{entry.action}</td>
                <td className="admin-table__muted">{entry.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="admin-card admin-card--gap" id="messages">
        <h2 className="admin-card__title">Messages</h2>
        <p className="admin-card__hint">
          Confirmations, alerts, reminders, thank-yous and password-reset links. “Not sent” means there was no way to deliver it: either email is
          not connected, or the person gave only a phone number.
        </p>
        <form className="admin-filters" method="get" action="/admin/audit#messages">
          <div className="field field--grow">
            <label className="field__label" htmlFor="q">
              Find messages
            </label>
            <input className="field__input" id="q" name="q" type="search" placeholder="Email address, phone number or kind of message" defaultValue={q} />
          </div>
          <button className="admin-button admin-button--primary" type="submit">
            Search
          </button>
        </form>
        <div className="admin-table__wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>To</th>
                <th>Kind</th>
                <th>Status</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {messages.length === 0 && (
                <tr>
                  <td className="admin-table__empty" colSpan={5}>
                    No messages yet.
                  </td>
                </tr>
              )}
              {messages.map((m) => (
                <tr key={m.id}>
                  <td>{formatDateTime(m.createdAt)}</td>
                  <td>{m.recipient.includes("@") ? m.recipient : displayPhone(m.recipient)}</td>
                  <td>{m.template}</td>
                  <td>
                    <span className={m.status === "sent" ? "admin-badge admin-badge--green" : m.status === "failed" ? "admin-badge admin-badge--red" : "admin-badge admin-badge--amber"}>{m.status.replace("-", " ")}</span>
                  </td>
                  <td className="admin-table__muted admin-table__message">{m.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
