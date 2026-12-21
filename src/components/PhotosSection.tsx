import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { TRANSLATABLE, localise } from "@/lib/outreach";
import { getPlacePhotos } from "@/lib/site-photos";
import { Reveal } from "./Reveal";

function Camera() {
  return (
    <svg className="photos__camera" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M6 15h8l3-5h14l3 5h8v24H6Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="24" cy="26" r="7.5" fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

/**
 * Home page photos. Once an outreach has happened and photos have been added
 * in the dashboard, shows the latest ones. Until then, tells visitors to watch
 * for photos from the next outreach.
 */
export async function PhotosSection({ next }: { next: { title: string; startsAt: Date } | null }) {
  const { locale, m } = await getI18n();
  const p = m.home.photos;

  const [latest, chosen] = await Promise.all([
    db.outreach.findFirst({
      where: { status: { in: ["PUBLISHED", "COMPLETED"] }, endsAt: { lt: new Date() } },
      orderBy: { startsAt: "desc" },
      include: { images: { orderBy: { order: "asc" }, take: 3 } },
    }),
    // Photos chosen for the home page in the dashboard come before the outreach gallery.
    getPlacePhotos("home", 3),
  ]);
  const shown = chosen.length > 0 ? chosen : (latest?.images ?? []);

  if (latest && shown.length > 0) {
    const title = localise(latest, locale, TRANSLATABLE.outreach).title;
    return (
      <Reveal className="section photos">
        <div className="container photos__inner">
          <div className="photos__copy">
            <p className="eyebrow">{p.eyebrow}</p>
            <h2 className="section__title">{p.galleryTitle}</h2>
            <p>{fill(p.galleryText, { title })}</p>
            <Link className="button button--outline" href={`/outreaches/${latest.slug}`}>
              {p.seeAll}
            </Link>
          </div>
          <div className="photos__frames">
            {shown.map((image) => (
              <figure className="photos__frame photos__frame--filled" key={image.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.caption ?? fill(p.photoAlt, { title })} loading="lazy" />
              </figure>
            ))}
          </div>
        </div>
      </Reveal>
    );
  }

  return (
    <Reveal className="section photos">
      <div className="container photos__inner">
        <div className="photos__copy">
          <p className="eyebrow">{p.eyebrow}</p>
          <h2 className="section__title">{p.teaserTitle}</h2>
          <p>{next ? fill(p.teaserText, { title: next.title, date: formatDate(next.startsAt, locale) }) : p.teaserNoNext}</p>
          <Link className="button button--outline" href="/stay-in-touch">
            {p.cta}
          </Link>
        </div>
        <div className="photos__frames" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div className="photos__frame" key={i}>
              <Camera />
              <span className="photos__soon">{p.frame}</span>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}
