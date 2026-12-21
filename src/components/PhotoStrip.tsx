import Link from "next/link";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { getRecentPhotos } from "@/lib/outreach";
import { getPlacePhotos } from "@/lib/site-photos";

/**
 * A row of photos. Shows the photos chosen for this place in the dashboard
 * (Media → Show on the website); until any are chosen, the latest outreach
 * photos; and nothing at all when there are none, so the page looks as before.
 */
export async function PhotoStrip({ place, take = 4, bare = false, fallback = true }: { place?: string; take?: number; bare?: boolean; fallback?: boolean }) {
  const { m } = await getI18n();
  const chosen = place ? await getPlacePhotos(place, take) : [];
  const recent = chosen.length === 0 && fallback ? await getRecentPhotos(take) : [];
  if (chosen.length === 0 && recent.length === 0) return null;

  const strip = (
    <div className="photo-strip">
      {chosen.map((photo) => (
        <figure className="photo-strip__item" key={photo.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={photo.caption ?? m.impact.sitePhotoAlt} loading="lazy" />
        </figure>
      ))}
      {recent.map((photo) => (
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
