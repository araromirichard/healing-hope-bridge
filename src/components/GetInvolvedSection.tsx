import { getI18n } from "@/lib/i18n/server";
import { getNextOutreach, getVolunteerTeams } from "@/lib/outreach";
import type { Intent } from "@/lib/validation";
import { GetInvolvedForm } from "./GetInvolvedForm";
import { ShareButton } from "./ShareButton";

/** The "Get involved" block: copy on one side, the sign-up form on the other. */
export async function GetInvolvedSection({ initialIntents, heading = "h2" }: { initialIntents?: Intent[]; heading?: "h1" | "h2" }) {
  const { locale, m } = await getI18n();
  const [teams, next] = await Promise.all([getVolunteerTeams(locale), getNextOutreach()]);
  const Heading = heading;
  return (
    <section className="section pledge" id="get-involved">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">{m.form.eyebrow}</p>
          <Heading className="section__title">{m.form.title}</Heading>
          <p>{m.form.intro}</p>
          <p className="pledge__aside">{m.form.aside}</p>
          <ShareButton text={m.common.shareText} />
        </div>
        <GetInvolvedForm teams={teams.map(({ id, name }) => ({ id, name }))} canPledgeBlood={Boolean(next)} initialIntents={initialIntents} />
      </div>
    </section>
  );
}
