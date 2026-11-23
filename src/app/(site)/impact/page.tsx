import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections";
import { formatDate, formatNumber } from "@/lib/format";
import { getNextOutreach, getPublicOutreaches } from "@/lib/outreach";

export const metadata: Metadata = {
  title: "Impact",
  description: "What Healing & Hope Bridge has done, outreach by outreach.",
};

export default async function ImpactPage() {
  const [{ past }, next] = await Promise.all([getPublicOutreaches(), getNextOutreach()]);
  const withResults = past.filter((o) => o.stats.length > 0);

  // Figures with the same label are added together across outreaches.
  const totals = new Map<string, number>();
  for (const outreach of withResults) for (const stat of outreach.stats) totals.set(stat.label, (totals.get(stat.label) ?? 0) + stat.value);

  return (
    <>
      <PageHero
        eyebrow="Impact"
        title="One outreach at a time."
        lead="Healing & Hope Bridge keeps a record of what each outreach did, so that everyone who gave, served or prayed can see what it added up to."
      />

      {withResults.length === 0 ? (
        <section className="section">
          <div className="container">
            <p className="notice notice--info">
              {next ? (
                <>
                  The record starts with <Link href={`/outreaches/${next.slug}`}>{next.title}</Link> on {formatDate(next.startsAt)}. Results will be
                  published here afterwards.
                </>
              ) : (
                "Results will be published here after each outreach."
              )}
            </p>
            <p className="page-hero__actions">
              <Link className="button button--primary" href="/get-involved">
                Be part of it
              </Link>
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="section impact">
            <div className="container">
              <p className="eyebrow eyebrow--light">So far</p>
              <h2 className="section__title section__title--light">
                Across {withResults.length} {withResults.length === 1 ? "outreach" : "outreaches"}.
              </h2>
              <div className="impact__grid">
                {[...totals.entries()].map(([label, value]) => (
                  <div className="impact__stat" key={label}>
                    <span className="impact__value">{formatNumber(value)}</span>
                    <span className="impact__label">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="section">
            <div className="container">
              <p className="eyebrow">Outreach by outreach</p>
              <div className="outreach-card__grid">
                {withResults.map((outreach) => (
                  <Link className="outreach-card" href={`/outreaches/${outreach.slug}`} key={outreach.id}>
                    <span className="outreach-card__date">{formatDate(outreach.startsAt)}</span>
                    <span className="outreach-card__title">{outreach.title}</span>
                    <span className="outreach-card__stats">
                      {outreach.stats.map((stat) => (
                        <span key={stat.id}>
                          <strong>{formatNumber(stat.value)}</strong> {stat.label}
                        </span>
                      ))}
                    </span>
                    <span className="outreach-card__link">See how it went</span>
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
