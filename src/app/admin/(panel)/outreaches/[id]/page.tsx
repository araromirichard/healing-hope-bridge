import { CanEdit } from "@/components/admin/CanEdit";
import type { OutreachService, ProgrammeArea } from "@prisma/client";
import { SendButton } from "@/components/admin/SendButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type FrenchField, FrenchFields } from "@/components/admin/FrenchFields";
import { OutreachForm } from "@/components/admin/OutreachForm";
import { can, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { anonymiseOutreach, deleteService, saveService, sendDonorReminder, sendOutreachMessages } from "../actions";

export const metadata = { title: "Edit outreach" };

const SERVICE_FRENCH: FrenchField[] = [
  { name: "name", label: "Service", kind: "text" },
  { name: "description", label: "Description", kind: "text" },
  { name: "audience", label: "Who it is for", kind: "text" },
];

function ServiceForm({ outreachId, areas, service }: { outreachId: string; areas: ProgrammeArea[]; service?: OutreachService }) {
  const key = service?.id ?? "new";
  return (
    <form className="admin-form service-form" action={saveService}>
      <input type="hidden" name="outreachId" value={outreachId} />
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="field field--half">
        <label className="field__label" htmlFor={`name-${key}`}>
          Service
        </label>
        <input className="field__input" id={`name-${key}`} name="name" defaultValue={service?.name} required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`area-${key}`}>
          Programme area
        </label>
        <select className="field__input" id={`area-${key}`} name="programmeAreaId" defaultValue={service?.programmeAreaId ?? ""}>
          <option value="">None</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`description-${key}`}>
          Description
        </label>
        <input className="field__input" id={`description-${key}`} name="description" defaultValue={service?.description} required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`audience-${key}`}>
          Who it is for <span className="field__optional">(optional)</span>
        </label>
        <input className="field__input" id={`audience-${key}`} name="audience" defaultValue={service?.audience ?? ""} />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`provider-${key}`}>
          Provided by <span className="field__optional">(optional)</span>
        </label>
        <input className="field__input" id={`provider-${key}`} name="provider" defaultValue={service?.provider ?? ""} />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor={`order-${key}`}>
          Position
        </label>
        <input className="field__input" id={`order-${key}`} name="order" type="number" defaultValue={service?.order ?? 0} />
      </div>
      <div className="field field--half">
        <label className="field__check">
          <input type="checkbox" name="isVisible" defaultChecked={service?.isVisible ?? true} />
          <span>Show on the site</span>
        </label>
      </div>
      <FrenchFields fields={SERVICE_FRENCH} value={service?.fr} idPrefix={`service-${key}`} />
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit">
          {service ? "Save service" : "Add service"}
        </button>
        {service && (
          <button className="admin-button admin-button--danger" type="submit" formAction={deleteService} formNoValidate>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

export default async function EditOutreachPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireViewer("outreaches");
  const { id } = await params;
  const query = await searchParams;
  const [outreach, areas] = await Promise.all([
    db.outreach.findUnique({ where: { id }, include: { services: { orderBy: { order: "asc" } }, _count: { select: { participations: true } } } }),
    db.programmeArea.findMany({ orderBy: { order: "asc" } }),
  ]);
  if (!outreach) notFound();
  const over = outreach.endsAt < new Date();

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">{outreach.title}</h1>
          <p className="admin-head__sub">
            <Link href="/admin/outreaches">All outreaches</Link>
          </p>
        </div>
        <div className="admin-head__actions">
          {outreach.status !== "DRAFT" && (
            <Link className="admin-button" href={`/outreaches/${outreach.slug}`} target="_blank">
              View on site
            </Link>
          )}
          <Link className="admin-button" href={`/admin/impact?outreach=${outreach.id}`}>
            Results and photos
          </Link>
        </div>
      </header>

      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">Saved.</p>}
      {query.sent && (
        <p className="notice notice--success">
          {query.sent} messages recorded.{" "}
          {Number(query.emailed) > 0
            ? `${query.emailed} went out by email; the rest have no email address and are listed in the activity log for a call or a text.`
            : "People with an email address are emailed once email is connected; everyone is listed in the activity log."}
        </p>
      )}
      {query.donorReminded !== undefined && (
        <p className={Number(query.failed) > 0 ? "notice" : "notice notice--success"}>
          Donor reminder: {query.donorReminded} emailed
          {Number(query.texted) > 0 && `, ${query.texted} texted`}
          {Number(query.failed) > 0 && `, ${query.failed} could not be sent (see the activity log)`}
          {Number(query.phoneOnly) > 0 && `, ${query.phoneOnly} have no email and are listed in the activity log for a call or a text`}
          {Number(query.skipped) > 0 && `, ${query.skipped} skipped because they were already reminded`}.
        </p>
      )}
      {query.anonymised && <p className="notice notice--success">Personal details removed for {query.anonymised} people.</p>}

      <section className="admin-card">
        <h2 className="admin-card__title">Details</h2>
        <CanEdit area="outreaches" locked>
          <OutreachForm outreach={outreach} />
        </CanEdit>
      </section>

      <section className="admin-card" id="services">
        <h2 className="admin-card__title">Services at this outreach</h2>
        <p className="admin-card__hint">What people can come for on the day, for example eye checks, breast examination, counselling.</p>
        {outreach.services.map((service) => (
          <CanEdit area="outreaches" locked key={service.id}>
            <ServiceForm outreachId={outreach.id} areas={areas} service={service} />
          </CanEdit>
        ))}
        <CanEdit area="outreaches">
          <h3 className="admin-card__subtitle">Add a service</h3>
          <ServiceForm outreachId={outreach.id} areas={areas} />
        </CanEdit>
      </section>

      <CanEdit area="outreaches">
        <section className="admin-card">
          <h2 className="admin-card__title">Messages</h2>
          <p className="admin-card__hint">
            {outreach._count.participations} people are signed up. Those who gave an email address are emailed, in the language they used; everyone is
            recorded in the activity log, so the team can call or text the rest.
          </p>
          <form className="admin-form__actions" action={sendOutreachMessages}>
            <input type="hidden" name="outreachId" value={outreach.id} />
            <SendButton name="kind" value="reminder" disabled={over}>
              Send reminder
            </SendButton>
            <SendButton name="kind" value="thank-you" disabled={!over}>
              Send thank-you
            </SendButton>
          </form>
          <h3 className="admin-card__subtitle">Blood donors</h3>
          <p className="admin-card__hint">
            Thanks each donor for volunteering and reminds them of the day: by email with their donor ID, QR code and the &ldquo;how to prepare&rdquo; list
            above, and by text message to every donor once SMS is connected under Settings.
            Anyone already reminded in the last three days is skipped, so it is safe to press again.
          </p>
          <form className="admin-form__actions" action={sendDonorReminder}>
            <input type="hidden" name="outreachId" value={outreach.id} />
            <SendButton className="admin-button admin-button--primary" disabled={over}>
              Remind blood donors
            </SendButton>
          </form>
        </section>
      </CanEdit>

      {can(admin, "owner") && over && (
        <section className="admin-card">
          <h2 className="admin-card__title">Remove personal details</h2>
          <p className="admin-card__hint">
            After the retention period, this removes names, phone numbers, emails and blood groups for people whose only connection to the programme is
            this outreach. Standing volunteers and people who asked to hear about future outreaches are kept. Counts stay. This cannot be undone.
          </p>
          <form className="admin-form admin-form--inline" action={anonymiseOutreach}>
            <input type="hidden" name="outreachId" value={outreach.id} />
            <div className="field">
              <label className="field__label" htmlFor="confirm">
                Type the outreach title to confirm
              </label>
              <input className="field__input" id="confirm" name="confirm" autoComplete="off" required />
            </div>
            <button className="admin-button admin-button--danger" type="submit">
              Remove details
            </button>
          </form>
        </section>
      )}
    </>
  );
}
