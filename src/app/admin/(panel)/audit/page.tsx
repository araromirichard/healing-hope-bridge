import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

export const metadata = { title: "Activity log" };

export default async function AuditPage() {
  await requireAdmin("OWNER");
  const [entries, messages] = await Promise.all([
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { adminUser: { select: { name: true } } } }),
    db.messageLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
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

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">Messages</h2>
        <p className="admin-card__hint">
          Confirmations, reminders and thank-yous. “Not sent” means no SMS, WhatsApp or email provider is connected yet, so the message was only
          recorded.
        </p>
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
                  <td>{displayPhone(m.recipient)}</td>
                  <td>{m.template}</td>
                  <td>
                    <span className={m.status === "sent" ? "admin-badge admin-badge--green" : m.status === "failed" ? "admin-badge admin-badge--red" : "admin-badge admin-badge--amber"}>{m.status.replace("-", " ")}</span>
                  </td>
                  <td className="admin-table__muted">{m.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
