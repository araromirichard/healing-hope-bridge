import Link from "next/link";
import { Countdown } from "@/components/Countdown";
import { GetInvolvedSection } from "@/components/GetInvolvedSection";
import { HeroVideo } from "@/components/HeroVideo";
import { ImpactBand } from "@/components/ImpactBand";
import { NextOutreachCard } from "@/components/NextOutreachCard";
import { PhotoStrip } from "@/components/PhotoStrip";
import { getAreaPhotos } from "@/lib/site-photos";
import { PhotosSection } from "@/components/PhotosSection";
import { AreasGrid, Faq, GiveGrid, OutreachSummary, Prepare, Quote, Reasons, Steps, TeamsList, titledList } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { getLatestPastOutreach, getNextOutreach, getProgrammeAreas, getVolunteerTeams } from "@/lib/outreach";
import { getSettings } from "@/lib/settings";
import { CHURCH_NAME } from "@/lib/site";

export default async function HomePage() {
  const { locale, m } = await getI18n();
  const h = m.home;
  const [next, areas, teams, settings, areaPhotos] = await Promise.all([getNextOutreach(locale), getProgrammeAreas(locale), getVolunteerTeams(locale), getSettings(), getAreaPhotos()]);
  // Between outreaches the home page falls back to the most recent one.
  const latest = next ? null : await getLatestPastOutreach(locale);
  const featured = next ?? latest;

  return (
    <>
      <section className="hero">
        <HeroVideo />
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">{h.eyebrow}</p>
            <h1 className="hero__title">
              <span className="hero__title-line">{h.titleA}</span> <span className="hero__title-line hero__title-accent">{h.titleB}</span>
            </h1>
            <p className="hero__also">{h.lead}</p>
            <div className="hero__actions">
              <Link className="button button--primary button--large" href="/get-involved">
                {m.nav.getInvolved}
              </Link>
              <Link className="button button--ghost button--large" href="/what-we-do">
                {m.nav.whatWeDo}
              </Link>
            </div>
          </div>
          {next && <NextOutreachCard outreach={next} label={h.nextLabel} linkText={h.nextLink} seal={h.seal} locale={locale} />}
          {latest && <NextOutreachCard outreach={latest} label={h.latestLabel} linkText={h.latestLink} seal={h.seal} locale={locale} />}
        </div>

        <div className="container">
          {next ? (
            <Countdown startsAt={next.startsAt.toISOString()} endsAt={next.endsAt.toISOString()} partners={next.partners} />
          ) : (
            <p className="notice notice--info hero__notice">
              {h.noNext} <Link href="/stay-in-touch">{h.noNextAsk}</Link>
              {h.noNextOr}
              <Link href="/get-involved">{h.noNextJoin}</Link>
              {h.noNextEnd}
            </p>
          )}
        </div>
      </section>

      <ImpactBand />

      <section className="section about" id="about">
        <div className="container about__inner">
          <div className="about__lead">
            <p className="eyebrow">{h.aboutEyebrow}</p>
            <h2 className="section__title">{h.aboutTitle}</h2>
          </div>
          <div className="about__body">
            <p>{fill(h.aboutP1, { church: CHURCH_NAME })}</p>
            <p>{h.aboutP2}</p>
            <div className="about__pillars">
              {h.pillars.map((pillar) => (
                <div className="about__pillar" key={pillar.title}>
                  <span className="about__pillar-title">{pillar.title}</span>
                  {pillar.text}
                </div>
              ))}
            </div>
            <PhotoStrip place="about" take={3} bare />
          </div>
        </div>
      </section>

      <section className="section services" id="what-we-do">
        <div className="container">
          <p className="eyebrow">{m.nav.whatWeDo}</p>
          <h2 className="section__title">{h.whatTitle}</h2>
          <AreasGrid areas={areas} photos={areaPhotos} />
          {next && (
            <p className="services__note">
              {h.whatNote} <Link href={`/outreaches/${next.slug}`}>{fill(h.whatNoteLink, { date: formatDate(next.startsAt, locale) })}</Link>
            </p>
          )}
        </div>
      </section>

      {featured && (
        <>
          <section className="section event" id="next-outreach">
            <OutreachSummary outreach={featured} eyebrow={next ? h.nextLabel : h.latestLabel} detailLink m={m} locale={locale} />
          </section>
          {next && (
            <>
              <Reasons items={titledList(next.reasons)} m={m} />
              <Steps items={titledList(next.steps)} eyebrow={m.sections.stepsEyebrow} title={m.sections.stepsTitle} />
              <Prepare eligibility={next.eligibility} prepare={next.prepare} partners={next.partners} m={m} />
            </>
          )}
        </>
      )}

      <section className="section give" id="give">
        <div className="container">
          <p className="eyebrow">{m.give.eyebrow}</p>
          <h2 className="section__title">{h.giveTitle}</h2>
          <GiveGrid settings={settings} dropOffInfo={next?.dropOffInfo} m={m} />
        </div>
      </section>

      <section className="section volunteer" id="volunteer">
        <div className="container volunteer__inner">
          <div className="volunteer__copy">
            <p className="eyebrow">{h.volEyebrow}</p>
            <h2 className="section__title">{h.volTitle}</h2>
            <p>{h.volText}</p>
            <Link className="button button--primary button--large" href="/get-involved?intent=volunteer">
              {h.volCta}
            </Link>
          </div>
          <TeamsList teams={teams} />
        </div>
      </section>

      <PhotosSection next={next} />

      <Quote m={m} />

      <GetInvolvedSection />

      {/* Questions are about taking part, so only for an outreach still to come. */}
      {next && <Faq items={titledList(next.faq)} m={m} />}
    </>
  );
}
