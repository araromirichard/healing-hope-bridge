import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareButton } from "@/components/ShareButton";
import { Faq, OutreachSummary, Prepare, Reasons, ServicesGrid, Steps, titledList } from "@/components/sections";
import { formatDate, formatNumber, formatTime, shortArea } from "@/lib/format";
import { getOutreachBySlug, isOver } from "@/lib/outreach";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const outreach = await getOutreachBySlug((await params).slug);
  if (!outreach) return {};
  const description = `${outreach.title}: ${formatDate(outreach.startsAt)}, ${formatTime(outreach.startsAt)}, ${shortArea(outreach.address)}. ${outreach.description}`;
  return {
    title: outreach.title,
    description,
    openGraph: { title: outreach.title, description, images: outreach.flyerUrl ? [outreach.flyerUrl] : undefined },
  };
}

export default async function OutreachPage({ params }: Props) {
  const outreach = await getOutreachBySlug((await params).slug);
  if (!outreach) notFound();
  const over = isOver(outreach);

  // Lets search engines show this as an event.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${outreach.title} | Healing & Hope Bridge`,
    description: outreach.description,
    startDate: outreach.startsAt.toISOString(),
    endDate: outreach.endsAt.toISOString(),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    isAccessibleForFree: true,
    location: { "@type": "Place", name: outreach.venueName, address: outreach.address },
    image: outreach.flyerUrl ? [new URL(outreach.flyerUrl, SITE_URL).toString()] : undefined,
    organizer: { "@type": "Organization", name: "Healing & Hope Bridge", url: SITE_URL },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className="section event event--top">
        <OutreachSummary outreach={outreach} eyebrow={over ? "Past outreach" : "Upcoming outreach"} />
      </section>

      {over && outreach.stats.length > 0 && (
        <section className="section impact">
          <div className="container">
            <p className="eyebrow eyebrow--light">How it went</p>
            <h2 className="section__title section__title--light">Thank you to everyone who came, gave and served.</h2>
            <div className="impact__grid">
              {outreach.stats.map((stat) => (
                <div className="impact__stat" key={stat.id}>
                  <span className="impact__value">{formatNumber(stat.value)}</span>
                  <span className="impact__label">{stat.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {over && outreach.images.length > 0 && (
        <section className="section">
          <div className="container">
            <p className="eyebrow">Gallery</p>
            <div className="gallery">
              {outreach.images.map((image) => (
                <figure className="gallery__item" key={image.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.caption ?? `${outreach.title} photo`} loading="lazy" />
                  {image.caption && <figcaption className="gallery__caption">{image.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section services">
        <div className="container">
          <p className="eyebrow">{over ? "What was offered" : "What’s happening on the day"}</p>
          <h2 className="section__title">One day. Many ways to be cared for.</h2>
          <p className="section__intro">{outreach.description}</p>
          <ServicesGrid outreach={outreach} />
        </div>
      </section>

      {!over && (
        <>
          <Reasons items={titledList(outreach.reasons)} />
          <Steps items={titledList(outreach.steps)} />
          <Prepare eligibility={outreach.eligibility} prepare={outreach.prepare} partners={outreach.partners} />
          <section className="section section--tint">
            <div className="container cta">
              <div>
                <p className="eyebrow">Count me in</p>
                <h2 className="section__title">Take part in this outreach.</h2>
                <p className="section__intro">Give blood, volunteer, or give food, clothes or cash. Coming for a health check or counselling? No sign-up needed.</p>
              </div>
              <div className="cta__actions">
                <Link className="button button--primary button--large" href={`/get-involved?outreach=${outreach.slug}`}>
                  Get involved
                </Link>
                <ShareButton text={`${outreach.title}: ${formatDate(outreach.startsAt)}, ${formatTime(outreach.startsAt)}, ${shortArea(outreach.address)}.`} />
              </div>
            </div>
          </section>
          <Faq items={titledList(outreach.faq)} />
        </>
      )}
    </>
  );
}
