import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections";
import { formatDate, formatNumber, shortArea } from "@/lib/format";
import { getPublicOutreaches } from "@/lib/outreach";

export const metadata: Metadata = {
  title: "Outreaches",
  description: "Upcoming and past Healing & Hope Bridge outreaches.",
};

type Listed = Awaited<ReturnType<typeof getPublicOutreaches>>["past"][number];

function OutreachCard({ outreach, past }: { outreach: Listed; past: boolean }) {
  return (
    <Link className="outreach-card" href={`/outreaches/${outreach.slug}`}>
      <span className="outreach-card__date">{formatDate(outreach.startsAt)}</span>
      <span className="outreach-card__title">{outreach.title}</span>
      <span className="outreach-card__place">{shortArea(outreach.address)}</span>
      {past && outreach.stats.length > 0 && (
        <span className="outreach-card__stats">
          {outreach.stats.slice(0, 3).map((stat) => (
            <span key={stat.id}>
              <strong>{formatNumber(stat.value)}</strong> {stat.label}
            </span>
          ))}
        </span>
      )}
      <span className="outreach-card__link">{past ? "See how it went" : "See details"}</span>
    </Link>
  );
}

export default async function OutreachesPage() {
  const { upcoming, past } = await getPublicOutreaches();
  return (
    <>
      <PageHero
        eyebrow="Outreaches"
        title="One bridge, crossed again and again."
        lead="Each outreach brings health checks, blood donation, counselling and welfare support to the community for a day."
      />
      <section className="section">
        <div className="container">
          <p className="eyebrow">Upcoming</p>
          {upcoming.length > 0 ? (
            <div className="outreach-card__grid">
              {upcoming.map((o) => (
                <OutreachCard key={o.id} outreach={o} past={false} />
              ))}
            </div>
          ) : (
            <p className="notice notice--info">
              The next outreach has not been announced yet. <Link href="/stay-in-touch">Ask us to let you know.</Link>
            </p>
          )}
        </div>
      </section>
      {past.length > 0 && (
        <section className="section section--tint">
          <div className="container">
            <p className="eyebrow">Past outreaches</p>
            <div className="outreach-card__grid">
              {past.map((o) => (
                <OutreachCard key={o.id} outreach={o} past />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
