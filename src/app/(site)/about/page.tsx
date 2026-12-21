import Link from "next/link";
import { PhotoStrip } from "@/components/PhotoStrip";
import { PageHero, Quote } from "@/components/sections";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { CHURCH_NAME } from "@/lib/site";

export const generateMetadata = () => pageMetadata("about");

export default async function AboutPage() {
  const { m } = await getI18n();
  const a = m.about;
  return (
    <>
      <PageHero eyebrow={a.eyebrow} title={a.title} lead={fill(a.lead, { church: CHURCH_NAME })} />
      <PhotoStrip place="about" fallback={false} />
      <section className="section">
        <div className="container about__inner">
          <div className="prose">
            <h2>{a.h1}</h2>
            <p>{a.p1}</p>
            <p>{a.p2}</p>
            <h2>{a.h2}</h2>
            <p>{a.p3}</p>
            <p>
              <Link href="/what-we-do">{a.seeWhat}</Link> {a.or} <Link href="/outreaches">{a.seeOutreaches}</Link>.
            </p>
          </div>
          <div className="about__pillars about__pillars--stacked">
            {m.home.pillars.map((pillar) => (
              <div className="about__pillar" key={pillar.title}>
                <span className="about__pillar-title">{pillar.title}</span>
                {pillar.text}
              </div>
            ))}
          </div>
        </div>
      </section>
      <Quote m={m} />
    </>
  );
}
