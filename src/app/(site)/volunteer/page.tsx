import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, TeamsList } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { getNextOutreach, getVolunteerTeams } from "@/lib/outreach";

export const metadata: Metadata = {
  title: "Be a volunteer",
  description: "Join the Healing & Hope Bridge team for the next outreach, or for the long run.",
};

export default async function VolunteerPage() {
  const [teams, next] = await Promise.all([getVolunteerTeams(), getNextOutreach()]);
  return (
    <>
      <PageHero
        eyebrow="Be a volunteer"
        title="Lend your hands."
        lead="This work runs on people. Join for the next outreach, or stay on the team for the ones that follow. You do not need to be a member of the church."
      >
        <Link className="button button--primary button--large" href="/get-involved?intent=volunteer">
          Sign up to volunteer
        </Link>
      </PageHero>
      <section className="section volunteer">
        <div className="container volunteer__inner">
          <div className="volunteer__copy">
            <p className="eyebrow">Teams</p>
            <h2 className="section__title">There is a place for you.</h2>
            <p>
              Tell us which team suits you when you sign up. Health professionals are especially welcome: doctors, nurses, optometrists, lab
              scientists and counsellors.
            </p>
            {next && (
              <p>
                The next outreach is <Link href={`/outreaches/${next.slug}`}>{next.title}</Link> on {formatDate(next.startsAt)}.
              </p>
            )}
          </div>
          <TeamsList teams={teams} />
        </div>
      </section>
      <section className="section section--tint">
        <div className="container">
          <p className="eyebrow">How it works</p>
          <ol className="steps__list">
            <li className="steps__item">
              <h3 className="steps__heading">Sign up</h3>
              <p className="steps__text">Tell us who you are and which team you prefer. It takes a minute.</p>
            </li>
            <li className="steps__item">
              <h3 className="steps__heading">Hear from us</h3>
              <p className="steps__text">A coordinator confirms your team and what to expect.</p>
            </li>
            <li className="steps__item">
              <h3 className="steps__heading">Serve</h3>
              <p className="steps__text">Come on the day, check in at the desk and join your team.</p>
            </li>
            <li className="steps__item">
              <h3 className="steps__heading">Stay on</h3>
              <p className="steps__text">If you wish, we will invite you to the next outreach too.</p>
            </li>
          </ol>
        </div>
      </section>
    </>
  );
}
