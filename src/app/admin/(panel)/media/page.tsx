import { CanEdit } from "@/components/admin/CanEdit";
import type { AssetKind } from "@prisma/client";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import Link from "next/link";
import { CopyLink } from "@/components/admin/CopyLink";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateCompact } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { formatBytes, storageDriver } from "@/lib/storage";
import { MediaUploader } from "./MediaUploader";
import { photoPlaces } from "@/lib/site-photos";
import { placePhoto, removeAsset } from "./actions";

export const metadata = { title: "Media" };

const SIZE = 48;

const KINDS: Record<AssetKind, string> = { PHOTO: "Photo", FLYER: "Flyer", FILE: "File" };
const FILTERS: [string, string][] = [["", "Everything"], ["PHOTO", "Photos"], ["FLYER", "Flyers"], ["FILE", "Other files"]];

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ kind?: string; error?: string; saved?: string; placed?: string; page?: string }> }) {
  await requireViewer("media");
  const params = await searchParams;
  const kind = params.kind && params.kind in KINDS ? (params.kind as AssetKind) : undefined;

  const shown = await db.asset.count({ where: kind ? { kind } : {} });
  const paging = slice(pageFrom(params.page), shown, SIZE);
  const [assets, total, flyers] = await Promise.all([
    db.asset.findMany({ where: kind ? { kind } : {}, orderBy: { createdAt: "desc" }, skip: paging.skip, take: paging.take, include: { outreach: { select: { title: true } }, image: { select: { id: true, outreachId: true, caption: true } } } }),
    db.asset.aggregate({ _sum: { size: true }, _count: true }),
    db.outreach.findMany({ where: { flyerUrl: { not: null } }, select: { flyerUrl: true, title: true } }),
  ]);
  const [places, outreaches] = await Promise.all([photoPlaces(), db.outreach.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } })]);
  const placeLabel = new Map(places);
  const flyerOf = new Map(flyers.map((o) => [o.flyerUrl, o.title]));
  const absolute = (url: string) => (url.startsWith("/") ? `${SITE_URL}${url}` : url);

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Media</h1>
          <p className="admin-head__sub">
            {total._count} {total._count === 1 ? "file" : "files"} · {formatBytes(total._sum.size ?? 0)} ·{" "}
            {storageDriver() === "blob" ? "kept in file storage" : "kept in the database (file storage is not connected here)"}
          </p>
        </div>
      </header>

      {params.error && <p className="notice">{params.error}</p>}
      {params.saved && <p className="notice notice--success">File deleted.</p>}
      {params.placed && <p className="notice notice--success">Saved where the photo is shown.</p>}

      <CanEdit area="media">
        <section className="admin-card">
          <h2 className="admin-card__title">Add files</h2>
          <p className="admin-card__hint">
            For anything the site or the team needs a link to: a sponsor’s logo, a consent form, a poster, photos. To put a photo on the website, open{" "}
            <strong>Show on the website</strong> under it and tick where it should appear. Outreach photos can also be added under <Link href="/admin/impact">Results</Link>.
          </p>
          <MediaUploader />
        </section>
      </CanEdit>

      <p className="admin-head__actions">
        {FILTERS.map(([value, label]) => (
          <Link key={value} className={(kind ?? "") === value ? "admin-button admin-button--on" : "admin-button"} href={value ? `/admin/media?kind=${value}` : "/admin/media"}>
            {label}
          </Link>
        ))}
      </p>

      {assets.length === 0 ? (
        <p className="notice notice--info">No files here yet.</p>
      ) : (
        <ul className="media-grid">
          {assets.map((asset) => {
            const gallery = asset.image ? outreaches.find((o) => o.id === asset.image!.outreachId) : undefined;
            const shownOn = asset.showOn.map((place) => placeLabel.get(place)).filter(Boolean);
            const use = asset.image
              ? `Photo in ${gallery?.title ?? "an outreach"}`
              : flyerOf.has(asset.url)
                ? `Flyer for ${flyerOf.get(asset.url)}`
                : shownOn.length
                  ? "Shown on the website"
                  : null;
            const isImage = asset.mimeType.startsWith("image/");
            return (
              <li className="media-grid__item" key={asset.id} id={`photo-${asset.id}`}>
                <a className="media-grid__thumb" href={asset.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${asset.name ?? "file"}`}>
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={asset.url} alt="" loading="lazy" />
                  ) : (
                    <span className="media-grid__doc">PDF</span>
                  )}
                </a>
                <div className="media-grid__body">
                  <p className="media-grid__name" title={asset.name ?? undefined}>
                    {asset.name ?? "Untitled"}
                  </p>
                  <p className="media-grid__meta">
                    <span className="admin-badge admin-badge--navy">{KINDS[asset.kind]}</span> {formatBytes(asset.size)}
                    {asset.width ? ` · ${asset.width}×${asset.height}` : ""} · {formatDateCompact(asset.createdAt)}
                  </p>
                  <p className="media-grid__use">{use ?? (asset.outreach ? `Uploaded for ${asset.outreach.title}, not in use` : "Not in use on the site")}</p>
                  {shownOn.length > 0 && <p className="media-grid__use">On: {shownOn.join(" · ")}</p>}
                  {isImage && (
                    <CanEdit area="media">
                      <details className="media-grid__place">
                        <summary>Show on the website</summary>
                        <form action={placePhoto}>
                          <input type="hidden" name="id" value={asset.id} />
                          <input type="hidden" name="page" value={params.page ?? ""} />
                          <fieldset className="media-grid__places">
                            <legend>Pages</legend>
                            {places.map(([place, label]) => (
                              <label className="field__check" key={place}>
                                <input type="checkbox" name="showOn" value={place} defaultChecked={asset.showOn.includes(place)} />
                                <span>{label}</span>
                              </label>
                            ))}
                          </fieldset>
                          <div className="field">
                            <label className="field__label" htmlFor={`gallery-${asset.id}`}>
                              Outreach photos
                            </label>
                            <select className="field__input" id={`gallery-${asset.id}`} name="outreachId" defaultValue={asset.image?.outreachId ?? ""}>
                              <option value="">Not in an outreach’s photos</option>
                              {outreaches.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label className="field__label" htmlFor={`caption-${asset.id}`}>
                              Caption <span className="field__optional">(describes the photo for people who cannot see it)</span>
                            </label>
                            <input className="field__input" id={`caption-${asset.id}`} name="caption" maxLength={200} defaultValue={asset.caption ?? asset.image?.caption ?? ""} />
                          </div>
                          <button className="admin-button admin-button--primary" type="submit">
                            Save
                          </button>
                        </form>
                      </details>
                    </CanEdit>
                  )}
                  <div className="admin-button__group">
                    <CopyLink value={absolute(asset.url)} />
                    {!use && (
                      <CanEdit area="media">
                        <form action={removeAsset}>
                          <input type="hidden" name="id" value={asset.id} />
                          <button className="admin-button admin-button--danger" type="submit">
                            Delete
                          </button>
                        </form>
                      </CanEdit>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager path="/admin/media" params={params} page={paging.page} total={shown} size={SIZE} />
    </>
  );
}
