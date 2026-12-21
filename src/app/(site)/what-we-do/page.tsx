import Link from "next/link";
import { PhotoStrip } from "@/components/PhotoStrip";
import { AreasGrid, PageHero, ServicesGrid } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getNextOutreach, getProgrammeAreas } from "@/lib/outreach";
import { getAreaPhotos } from "@/lib/site-photos";

export const generateMetadata = () => pageMetadata("whatWeDo");

export default async function WhatWeDoPage() {
  const { locale, m } = await getI18n();
  const w = m.whatWeDo;
  const [areas, next, areaPhotos] = await Promise.all([getProgrammeAreas(locale), getNextOutreach(locale), getAreaPhotos()]);
  return (
    <>
      <PageHero eyebrow={w.eyebrow} title={w.title} lead={w.lead} />
      {/* Once areas have their own photos, the cards carry them instead. */}
      {areaPhotos.size === 0 && <PhotoStrip />}
      <section className="section services">
        <div className="container">
          <AreasGrid areas={areas} photos={areaPhotos} />
        </div>
      </section>
      {next && (
        <section className="section">
          <div className="container">
            <p className="eyebrow">{w.nextEyebrow}</p>
            <h2 className="section__title">{next.title}</h2>
            <p className="section__intro">{fill(w.nextIntro, { date: formatDate(next.startsAt, locale), venue: next.venueName })}</p>
            <ServicesGrid outreach={next} m={m} />
            <p className="services__note">
              <Link href={`/outreaches/${next.slug}`}>{w.fullDetails}</Link>
            </p>
          </div>
        </section>
      )}
    </>
  );
}
