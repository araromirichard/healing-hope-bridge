import Link from "next/link";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { getRecentPhotos } from "@/lib/outreach";

/**
 * A row of the latest outreach photos, each linking to its outreach. Shows
 * nothing until photos have been added in the dashboard, so pages look as
 * they do now until then.
 */
export async function PhotoStrip({ take = 4, bare = false }: { take?: number; bare?: boolean }) {
  const { m } = await getI18n();
  const photos = await getRecentPhotos(take);
  if (photos.length === 0) return null;

  const strip = (
    <div className="photo-strip">
      {photos.map((photo) => (
        <Link className="photo-strip__item" href={`/outreaches/${photo.outreach.slug}`} key={photo.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={photo.caption ?? fill(m.impact.photoAlt, { title: photo.outreach.title })} loading="lazy" />
        </Link>
      ))}
    </div>
  );
  if (bare) return strip;
  return (
    <section className="section photo-strip__section">
      <div className="container">
        <p className="eyebrow">{m.impact.photosEyebrow}</p>
        {strip}
      </div>
    </section>
  );
}
