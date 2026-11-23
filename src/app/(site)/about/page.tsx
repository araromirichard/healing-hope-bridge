import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Quote } from "@/components/sections";
import { CHURCH_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Healing & Hope Bridge is the ongoing community welfare outreach of Church of God Mission Int'l, Living Springs.",
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="The church, crossing over to where the need is."
        lead={`Healing & Hope Bridge is the outreach programme of ${CHURCH_NAME}. It carries practical care from the church into the community around us.`}
      />
      <section className="section">
        <div className="container about__inner">
          <div className="prose">
            <h2>A standing commitment</h2>
            <p>
              Healing &amp; Hope Bridge is not a one-off event. It is a continuing programme: health checks, blood donation, counselling, and food
              and clothing for families who need them.
            </p>
            <p>
              The work is carried out through outreaches held in the community, and through giving and volunteering in between. Each outreach is
              one more crossing of the same bridge.
            </p>
            <h2>Who it is for</h2>
            <p>
              Everyone in the community is welcome, whether you are coming to be cared for, to give, or to serve. You do not need to be a member
              of the church.
            </p>
            <p>
              <Link href="/what-we-do">See what we do</Link> or <Link href="/outreaches">look at our outreaches</Link>.
            </p>
          </div>
          <div className="about__pillars about__pillars--stacked">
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
      </section>
      <Quote />
    </>
  );
}
