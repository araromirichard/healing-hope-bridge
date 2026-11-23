import type { Metadata } from "next";
import Link from "next/link";
import { AreasGrid, PageHero, ServicesGrid } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { getNextOutreach, getProgrammeAreas } from "@/lib/outreach";

export const metadata: Metadata = {
  title: "What we do",
  description: "Health checks, blood donation, counselling and welfare support for our community, all year round.",
};

export default async function WhatWeDoPage() {
  const [areas, next] = await Promise.all([getProgrammeAreas(), getNextOutreach()]);
  return (
    <>
      <PageHero
        eyebrow="What we do"
        title="Care for the whole person."
        lead="Four areas of care make up Healing & Hope Bridge. Every outreach brings them together in one place, close to home."
      />
      <section className="section services">
        <div className="container">
          <AreasGrid areas={areas} />
        </div>
      </section>
      {next && (
        <section className="section">
          <div className="container">
            <p className="eyebrow">At the next outreach</p>
            <h2 className="section__title">{next.title}</h2>
            <p className="section__intro">
              {formatDate(next.startsAt)} at {next.venueName}. These services will be available on the day. Health checks and counselling need no
              sign-up: just come along.
            </p>
            <ServicesGrid outreach={next} />
            <p className="services__note">
              <Link href={`/outreaches/${next.slug}`}>Full details of this outreach</Link>
            </p>
          </div>
        </section>
      )}
    </>
  );
}
