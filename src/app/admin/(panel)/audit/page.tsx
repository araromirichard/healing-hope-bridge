import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import { can, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

export const metadata = { title: "Activity log" };

const SIZE = 50;
/** Kept whole in the log when they could not be emailed, so they may hold a working password or reset link. */
const SIGN_IN_MESSAGES = ["teamLogin", "passwordReset"];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; mpage?: string }> }) {
  const owner = can(await requireViewer("owner"), "owner");
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const messageWhere = q ? { OR: [{ recipient: { contains: q, mode: "insensitive" as const } }, { template: { contains: q, mode: "insensitive" as const } }] } : {};
  const [entryTotal, messageTotal] = await Promise.all([db.auditLog.count(), db.messageLog.count({ where: messageWhere })]);
  const entryPage = slice(pageFrom(params.page), entryTotal, SIZE);
  const messagePage = slice(pageFrom(params.mpage), messageTotal, SIZE);
  const [entries, messages] = await Promise.all([
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: entryPage.skip, take: entryPage.take, include: { adminUser: { select: { name: true } } } }),
    db.messageLog.findMany({ where: messageWhere, orderBy: { createdAt: "desc" }, skip: messagePage.skip, take: messagePage.take }),
  ]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Activity log</h1>
          <p className="admin-head__sub">Who signed in, exported, edited or removed something, newest first.</p>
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
      <Pager path="/admin/audit" params={params} page={entryPage.page} total={entryTotal} size={SIZE} />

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
                  <td className="admin-table__muted admin-table__message">{!owner && SIGN_IN_MESSAGES.includes(m.template) ? "Hidden: messages with sign-in details are only for the super admin." : m.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager path="/admin/audit" params={params} page={messagePage.page} total={messageTotal} size={SIZE} param="mpage" anchor="messages" />
      </section>
    </>
  );
}
