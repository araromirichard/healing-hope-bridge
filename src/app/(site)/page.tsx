import Link from "next/link";
import { Countdown } from "@/components/Countdown";
import { GetInvolvedSection } from "@/components/GetInvolvedSection";
import { NextOutreachCard } from "@/components/NextOutreachCard";
import { AreasGrid, Faq, GiveGrid, OutreachSummary, Prepare, Quote, Reasons, Steps, TeamsList, titledList } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { getLatestPastOutreach, getNextOutreach, getProgrammeAreas, getVolunteerTeams } from "@/lib/outreach";
import { getSettings } from "@/lib/settings";
import { CHURCH_NAME } from "@/lib/site";

export default async function HomePage() {
  const [next, areas, teams, settings] = await Promise.all([getNextOutreach(), getProgrammeAreas(), getVolunteerTeams(), getSettings()]);
  // Between outreaches the home page falls back to the most recent one.
  const latest = next ? null : await getLatestPastOutreach();
  const featured = next ?? latest;

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">An outreach of Church of God Mission Int’l · Living Springs</p>
            <h1 className="hero__title">
              <span className="hero__title-line">A bridge to</span>{" "}
              <span className="hero__title-line hero__title-accent">healing &amp; hope.</span>
            </h1>
            <p className="hero__also">
              Healing &amp; Hope Bridge is our standing commitment to the community around us: health checks, blood donation, counselling, and food
              and clothing for families. It continues from one outreach to the next.
            </p>
            <div className="hero__actions">
              <Link className="button button--primary button--large" href="/get-involved">
                Get involved
              </Link>
              <Link className="button button--ghost button--large" href="/what-we-do">
                What we do
              </Link>
            </div>
          </div>
          {next && <NextOutreachCard outreach={next} label="Next outreach" linkText="See what’s happening" />}
          {latest && <NextOutreachCard outreach={latest} label="Latest outreach" linkText="See how it went" />}
        </div>

        <div className="container">
          {next ? (
            <Countdown startsAt={next.startsAt.toISOString()} endsAt={next.endsAt.toISOString()} partners={next.partners} />
          ) : (
            <p className="notice notice--info hero__notice">
              The next outreach will be announced here. <Link href="/stay-in-touch">Ask us to let you know</Link>, or{" "}
              <Link href="/get-involved">join the team</Link> in the meantime.
            </p>
          )}
        </div>
      </section>

      <section className="section about" id="about">
        <div className="container about__inner">
          <div className="about__lead">
            <p className="eyebrow">What is Healing &amp; Hope Bridge?</p>
            <h2 className="section__title">The church, crossing over to where the need is.</h2>
          </div>
          <div className="about__body">
            <p>
              Healing &amp; Hope Bridge is the outreach programme of {CHURCH_NAME}. It exists to carry practical care from the church into the
              community around us, to people we may never meet, at the moment they need it most.
            </p>
            <p>
              It is not a one-off event. Each outreach is one more crossing of the same bridge, and the work carries on between them through the
              people who give, serve and pray.
            </p>
            <div className="about__pillars">
              <div className="about__pillar">
                <span className="about__pillar-title">Healing</span>Meeting real medical needs with real help.
              </div>
              <div className="about__pillar">
                <span className="about__pillar-title">Hope</span>Reminding families they are not facing it alone.
              </div>
              <div className="about__pillar">
                <span className="about__pillar-title">Bridge</span>Connecting those who can give with those in need.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section services" id="what-we-do">
        <div className="container">
          <p className="eyebrow">What we do</p>
          <h2 className="section__title">Care for the whole person.</h2>
          <AreasGrid areas={areas} />
          {next && (
            <p className="services__note">
              Every outreach brings these together in one place.{" "}
              <Link href={`/outreaches/${next.slug}`}>The next one is on {formatDate(next.startsAt)}.</Link>
            </p>
          )}
        </div>
      </section>

      {featured && (
        <>
          <section className="section event" id="next-outreach">
            <OutreachSummary outreach={featured} eyebrow={next ? "Next outreach" : "Latest outreach"} detailLink />
          </section>
          {next && (
            <>
              <Reasons items={titledList(next.reasons)} />
              <Steps items={titledList(next.steps)} />
              <Prepare eligibility={next.eligibility} prepare={next.prepare} partners={next.partners} />
            </>
          )}
        </>
      )}

      <section className="section give" id="give">
        <div className="container">
          <p className="eyebrow">Ways to give</p>
          <h2 className="section__title">Not everyone can give blood. Everyone can give something.</h2>
          <GiveGrid settings={settings} dropOffInfo={featured?.dropOffInfo} />
        </div>
      </section>

      <section className="section volunteer" id="volunteer">
        <div className="container volunteer__inner">
          <div className="volunteer__copy">
            <p className="eyebrow">Be a volunteer</p>
            <h2 className="section__title">Lend your hands.</h2>
            <p>
              This work runs on people. Join for the next outreach, or stay on the team for the ones that follow. Whether you are a health
              professional or simply willing, there is a place for you. You do not need to be a member of the church.
            </p>
            <Link className="button button--primary button--large" href="/get-involved?intent=volunteer">
              Sign up to volunteer
            </Link>
          </div>
          <TeamsList teams={teams} />
        </div>
      </section>

      <Quote />

      <GetInvolvedSection />

      {featured && <Faq items={titledList(featured.faq)} />}
    </>
  );
}
