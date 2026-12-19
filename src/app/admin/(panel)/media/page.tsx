import type { AssetKind } from "@prisma/client";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import Link from "next/link";
import { CopyLink } from "@/components/admin/CopyLink";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateCompact } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { formatBytes, storageDriver } from "@/lib/storage";
import { MediaUploader } from "./MediaUploader";
import { removeAsset } from "./actions";

export const metadata = { title: "Media" };

const SIZE = 48;

const KINDS: Record<AssetKind, string> = { PHOTO: "Photo", FLYER: "Flyer", FILE: "File" };
const FILTERS: [string, string][] = [["", "Everything"], ["PHOTO", "Photos"], ["FLYER", "Flyers"], ["FILE", "Other files"]];

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ kind?: string; error?: string; saved?: string; page?: string }> }) {
  await requireAdmin("media");
  const params = await searchParams;
  const kind = params.kind && params.kind in KINDS ? (params.kind as AssetKind) : undefined;

  const shown = await db.asset.count({ where: kind ? { kind } : {} });
  const paging = slice(pageFrom(params.page), shown, SIZE);
  const [assets, total, flyers] = await Promise.all([
    db.asset.findMany({ where: kind ? { kind } : {}, orderBy: { createdAt: "desc" }, skip: paging.skip, take: paging.take, include: { outreach: { select: { title: true } }, image: { select: { id: true } } } }),
    db.asset.aggregate({ _sum: { size: true }, _count: true }),
    db.outreach.findMany({ where: { flyerUrl: { not: null } }, select: { flyerUrl: true, title: true } }),
  ]);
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

      <section className="admin-card">
        <h2 className="admin-card__title">Add files</h2>
        <p className="admin-card__hint">
          For anything the site or the team needs a link to: a sponsor’s logo, a consent form, a poster. Outreach photos are added under{" "}
          <Link href="/admin/impact">Results</Link>, and a flyer on its outreach’s page; both also appear here.
        </p>
        <MediaUploader />
      </section>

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
            const use = asset.image ? `Photo in ${asset.outreach?.title ?? "an outreach"}` : flyerOf.has(asset.url) ? `Flyer for ${flyerOf.get(asset.url)}` : null;
            const isImage = asset.mimeType.startsWith("image/");
            return (
              <li className="media-grid__item" key={asset.id}>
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
                  <div className="admin-button__group">
                    <CopyLink value={absolute(asset.url)} />
                    {!use && (
                      <form action={removeAsset}>
                        <input type="hidden" name="id" value={asset.id} />
                        <button className="admin-button admin-button--danger" type="submit">
                          Delete
                        </button>
                      </form>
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
