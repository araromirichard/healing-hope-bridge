import { getNextOutreach, getVolunteerTeams } from "@/lib/outreach";
import type { Intent } from "@/lib/validation";
import { GetInvolvedForm } from "./GetInvolvedForm";
import { ShareButton } from "./ShareButton";

/** The "Get involved" block: copy on one side, the sign-up form on the other. */
export async function GetInvolvedSection({ initialIntents, heading = "h2" }: { initialIntents?: Intent[]; heading?: "h1" | "h2" }) {
  const [teams, next] = await Promise.all([getVolunteerTeams(), getNextOutreach()]);
  const Heading = heading;
  return (
    <section className="section pledge" id="get-involved">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">Count me in</p>
          <Heading className="section__title">Get involved</Heading>
          <p>
            Tell us how you would like to take part: give blood, volunteer, or give food, clothes or cash. It takes less than a minute, and the
            team will follow up with you.
          </p>
          <p className="pledge__aside">Coming for a health check or counselling? No sign-up needed. Just come along on the day.</p>
          <ShareButton text="Healing & Hope Bridge: health checks, blood donation, counselling and welfare support for our community." />
        </div>
        <GetInvolvedForm teams={teams.map(({ id, name }) => ({ id, name }))} canPledgeBlood={Boolean(next)} initialIntents={initialIntents} />
      </div>
    </section>
  );
}
