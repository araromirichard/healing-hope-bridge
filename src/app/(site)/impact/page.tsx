import Link from "next/link";
import { PageHero } from "@/components/sections";
import { formatDate, formatNumber } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { PhotoStrip } from "@/components/PhotoStrip";
import { getImpactTotals, getNextOutreach } from "@/lib/outreach";

export const generateMetadata = () => pageMetadata("impact");

export default async function ImpactPage() {
  const { locale, m } = await getI18n();
  const i = m.impact;
  // Figures with the same label are added together across outreaches.
  const [{ withResults, totals }, next] = await Promise.all([getImpactTotals(locale), getNextOutreach(locale)]);

  return (
    <>
      <PageHero eyebrow={i.eyebrow} title={i.title} lead={i.lead} />

      {withResults.length === 0 ? (
        <section className="section">
          <div className="container">
            <p className="notice notice--info">
              {next ? <Link href={`/outreaches/${next.slug}`}>{fill(i.startsWith, { title: next.title, date: formatDate(next.startsAt, locale) })}</Link> : i.later}
            </p>
            <p className="page-hero__actions">
              <Link className="button button--primary" href="/get-involved">
                {i.bePart}
              </Link>
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="section impact">
            <div className="container">
              <p className="eyebrow eyebrow--light">{i.soFar}</p>
              <h2 className="section__title section__title--light">{withResults.length === 1 ? i.acrossOne : fill(i.acrossMany, { count: withResults.length })}</h2>
              <div className="impact__grid">
                {totals.map(([label, value]) => (
                  <div className="impact__stat" key={label}>
                    <span className="impact__value">{formatNumber(value, locale)}</span>
                    <span className="impact__label">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <PhotoStrip place="impact" take={8} />

          <section className="section">
            <div className="container">
              <p className="eyebrow">{i.byOutreach}</p>
              <div className="outreach-card__grid">
                {withResults.map((outreach) => (
                  <Link className="outreach-card" href={`/outreaches/${outreach.slug}`} key={outreach.id}>
                    <span className="outreach-card__date">{formatDate(outreach.startsAt, locale)}</span>
                    <span className="outreach-card__title">{outreach.title}</span>
                    <span className="outreach-card__stats">
                      {outreach.stats.map((stat) => (
                        <span key={stat.id}>
                          <strong>{formatNumber(stat.value, locale)}</strong> {stat.label}
                        </span>
                      ))}
                    </span>
                    <span className="outreach-card__link">{m.common.seeHowItWent}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
