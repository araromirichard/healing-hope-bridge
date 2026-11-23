import Link from "next/link";
import { PageHero } from "@/components/sections";
import { formatDate, formatNumber, shortArea } from "@/lib/format";
import type { Messages } from "@/lib/i18n/en";
import type { Locale } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getPublicOutreaches } from "@/lib/outreach";

export const generateMetadata = () => pageMetadata("outreaches");

type Listed = Awaited<ReturnType<typeof getPublicOutreaches>>["past"][number];

function OutreachCard({ outreach, past, m, locale }: { outreach: Listed; past: boolean; m: Messages; locale: Locale }) {
  return (
    <Link className="outreach-card" href={`/outreaches/${outreach.slug}`}>
      <span className="outreach-card__date">{formatDate(outreach.startsAt, locale)}</span>
      <span className="outreach-card__title">{outreach.title}</span>
      <span className="outreach-card__place">{shortArea(outreach.address)}</span>
      {past && outreach.stats.length > 0 && (
        <span className="outreach-card__stats">
          {outreach.stats.slice(0, 3).map((stat) => (
            <span key={stat.id}>
              <strong>{formatNumber(stat.value, locale)}</strong> {stat.label}
            </span>
          ))}
        </span>
      )}
      <span className="outreach-card__link">{past ? m.common.seeHowItWent : m.common.seeDetails}</span>
    </Link>
  );
}

export default async function OutreachesPage() {
  const { locale, m } = await getI18n();
  const o = m.outreaches;
  const { upcoming, past } = await getPublicOutreaches(locale);
  return (
    <>
      <PageHero eyebrow={o.eyebrow} title={o.title} lead={o.lead} />
      <section className="section">
        <div className="container">
          <p className="eyebrow">{o.upcoming}</p>
          {upcoming.length > 0 ? (
            <div className="outreach-card__grid">
              {upcoming.map((outreach) => (
                <OutreachCard key={outreach.id} outreach={outreach} past={false} m={m} locale={locale} />
              ))}
            </div>
          ) : (
            <p className="notice notice--info">
              {o.none} <Link href="/stay-in-touch">{o.noneLink}</Link>
            </p>
          )}
        </div>
      </section>
      {past.length > 0 && (
        <section className="section section--tint">
          <div className="container">
            <p className="eyebrow">{o.past}</p>
            <div className="outreach-card__grid">
              {past.map((outreach) => (
                <OutreachCard key={outreach.id} outreach={outreach} past m={m} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
