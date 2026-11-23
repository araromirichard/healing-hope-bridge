import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { pickOutreach } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { addImage, deleteImage, deleteStat, fillFromRecords, saveStat } from "./actions";

export const metadata = { title: "Results and photos" };

export default async function ImpactAdminPage({ searchParams }: { searchParams: Promise<{ outreach?: string; error?: string; saved?: string }> }) {
  await requireAdmin("COORDINATOR");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);

  if (!selected) {
    return (
      <>
        <header className="admin-head">
          <h1 className="admin-head__title">Results and photos</h1>
        </header>
        <p className="notice notice--info">No outreach has been set up yet.</p>
      </>
    );
  }

  const outreachId = selected.id;
  const [stats, images] = await Promise.all([
    db.impactStat.findMany({ where: { outreachId }, orderBy: { order: "asc" } }),
    db.galleryImage.findMany({ where: { outreachId }, orderBy: { order: "asc" } }),
  ]);
  const over = selected.endsAt < new Date();

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Results and photos</h1>
          <p className="admin-head__sub">
            {selected.title} · <Link href={`/admin/outreaches/${outreachId}`}>Edit outreach</Link>
          </p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} />
      </header>

      {params.error && <p className="notice">{params.error}</p>}
      {params.saved && <p className="notice notice--success">Saved.</p>}
      {!over && <p className="notice notice--info">This outreach has not ended. Results and photos appear on the site once it has.</p>}

      <section className="admin-card">
        <h2 className="admin-card__title">Headline figures</h2>
        <p className="admin-card__hint">For example units of blood, people seen for eye checks, families supported, volunteers. Shown on the outreach page and added into the Impact totals.</p>
        {stats.map((stat) => (
          <form className="admin-form admin-form--inline service-form" action={saveStat} key={stat.id}>
            <input type="hidden" name="outreachId" value={outreachId} />
            <input type="hidden" name="id" value={stat.id} />
            <div className="field field--grow">
              <label className="field__label" htmlFor={`label-${stat.id}`}>
                Label
              </label>
              <input className="field__input" id={`label-${stat.id}`} name="label" defaultValue={stat.label} required />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`value-${stat.id}`}>
                Figure
              </label>
              <input className="field__input" id={`value-${stat.id}`} name="value" inputMode="numeric" defaultValue={stat.value} required />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`order-${stat.id}`}>
                Position
              </label>
              <input className="field__input" id={`order-${stat.id}`} name="order" type="number" defaultValue={stat.order} />
            </div>
            <button className="admin-button" type="submit">
              Save
            </button>
            <button className="admin-button admin-button--danger" type="submit" formAction={deleteStat} formNoValidate>
              Remove
            </button>
          </form>
        ))}
        <h3 className="admin-card__subtitle">Add a figure</h3>
        <form className="admin-form admin-form--inline" action={saveStat}>
          <input type="hidden" name="outreachId" value={outreachId} />
          <div className="field field--grow">
            <label className="field__label" htmlFor="label-new">
              Label
            </label>
            <input className="field__input" id="label-new" name="label" placeholder="Units of blood" required />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="value-new">
              Figure
            </label>
            <input className="field__input" id="value-new" name="value" inputMode="numeric" required />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="order-new">
              Position
            </label>
            <input className="field__input" id="order-new" name="order" type="number" defaultValue={stats.length} />
          </div>
          <button className="admin-button admin-button--primary" type="submit">
            Add
          </button>
        </form>
        <form className="admin-card__footer" action={fillFromRecords}>
          <input type="hidden" name="outreachId" value={outreachId} />
          <button className="admin-button" type="submit">
            Fill in from check-in records
          </button>
          <span className="admin-table__muted">Adds or updates donors, first-time donors, volunteers who served and gifts received. Check them before publishing.</span>
        </form>
      </section>

      <section className="admin-card">
        <h2 className="admin-card__title">Photos</h2>
        <p className="admin-card__hint">Paste a link to each photo (https://…). Only use photos people have agreed to appear in, and never photos taken inside a health check or counselling area.</p>
        {images.length > 0 && (
          <div className="gallery gallery--admin">
            {images.map((image) => (
              <figure className="gallery__item" key={image.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.caption ?? ""} loading="lazy" />
                <figcaption className="gallery__caption">{image.caption}</figcaption>
                <form action={deleteImage}>
                  <input type="hidden" name="outreachId" value={outreachId} />
                  <input type="hidden" name="id" value={image.id} />
                  <button className="admin-button admin-button--danger" type="submit">
                    Remove
                  </button>
                </form>
              </figure>
            ))}
          </div>
        )}
        <h3 className="admin-card__subtitle">Add a photo</h3>
        <form className="admin-form admin-form--inline" action={addImage}>
          <input type="hidden" name="outreachId" value={outreachId} />
          <div className="field field--grow">
            <label className="field__label" htmlFor="url">
              Photo link
            </label>
            <input className="field__input" id="url" name="url" type="url" placeholder="https://" required />
          </div>
          <div className="field field--grow">
            <label className="field__label" htmlFor="caption">
              Caption <span className="field__optional">(also read out by screen readers)</span>
            </label>
            <input className="field__input" id="caption" name="caption" />
          </div>
          <input type="hidden" name="order" value={images.length} />
          <button className="admin-button admin-button--primary" type="submit">
            Add photo
          </button>
        </form>
      </section>
    </>
  );
}
