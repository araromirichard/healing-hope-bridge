import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

export const metadata = { title: "Enquiries" };

async function setHandled(form: FormData) {
  "use server";
  const admin = await requireAdmin("COORDINATOR");
  const id = String(form.get("id") ?? "");
  const handled = form.get("handled") === "1";
  if (!(await db.enquiry.findUnique({ where: { id } }))) return;
  await db.enquiry.update({ where: { id }, data: { status: handled ? "HANDLED" : "NEW" } });
  await audit(admin.id, handled ? "enquiry-handled" : "enquiry-reopened", "Enquiry", id);
  revalidatePath("/admin/enquiries");
}

export default async function EnquiriesPage() {
  await requireAdmin("COORDINATOR");
  const [enquiries, subscribers] = await Promise.all([
    db.enquiry.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200 }),
    db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { consentAt: "desc" }, take: 500 }),
  ]);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Enquiries</h1>
          <p className="admin-head__sub">{enquiries.filter((e) => e.status === "NEW").length} waiting for a reply</p>
        </div>
      </header>

      <div className="admin-table__wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>From</th>
              <th>Message</th>
              <th>Received</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {enquiries.length === 0 && (
              <tr>
                <td className="admin-table__empty" colSpan={4}>
                  No messages yet.
                </td>
              </tr>
            )}
            {enquiries.map((enquiry) => (
              <tr key={enquiry.id}>
                <td>
                  <span className="admin-table__strong">{enquiry.name}</span>{" "}
                  <span className={enquiry.kind === "PARTNER" ? "admin-badge admin-badge--navy" : "admin-badge"}>{enquiry.kind === "PARTNER" ? "Partner" : "Contact"}</span>
                  {enquiry.organisation && <div>{enquiry.organisation}</div>}
                  <div className="admin-table__muted">
                    {enquiry.phone && <a href={`tel:${enquiry.phone}`}>{displayPhone(enquiry.phone)}</a>}
                    {enquiry.phone && enquiry.email && " · "}
                    {enquiry.email && <a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>}
                  </div>
                </td>
                <td>
                  {enquiry.supportType && <div className="admin-table__strong">{enquiry.supportType}</div>}
                  <span className="admin-table__message">{enquiry.message}</span>
                </td>
                <td>{formatDateTime(enquiry.createdAt)}</td>
                <td>
                  <form action={setHandled}>
                    <input type="hidden" name="id" value={enquiry.id} />
                    <input type="hidden" name="handled" value={enquiry.status === "NEW" ? "1" : "0"} />
                    <button className={enquiry.status === "NEW" ? "admin-button admin-button--primary" : "admin-button"} type="submit">
                      {enquiry.status === "NEW" ? "Mark replied" : "Reopen"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">Asked to hear about the next outreach</h2>
        <p className="admin-card__hint">{subscribers.length} people left a phone number or email under “Stay in touch”.</p>
        {subscribers.length > 0 && (
          <ul className="admin-list">
            {subscribers.map((s) => (
              <li key={s.id}>{s.contact.startsWith("+234") ? displayPhone(s.contact) : s.contact}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
