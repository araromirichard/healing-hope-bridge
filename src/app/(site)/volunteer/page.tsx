import Link from "next/link";
import { PhotoStrip } from "@/components/PhotoStrip";
import { PageHero, Steps, TeamsList } from "@/components/sections";
import { formatDate } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getNextOutreach, getVolunteerTeams } from "@/lib/outreach";

export const generateMetadata = () => pageMetadata("volunteer");

export default async function VolunteerPage() {
  const { locale, m } = await getI18n();
  const v = m.volunteer;
  const [teams, next] = await Promise.all([getVolunteerTeams(locale), getNextOutreach(locale)]);
  return (
    <>
      <PageHero eyebrow={v.eyebrow} title={v.title} lead={v.lead}>
        <Link className="button button--primary button--large" href="/get-involved?intent=volunteer">
          {v.cta}
        </Link>
      </PageHero>
      <PhotoStrip place="volunteer" fallback={false} />
      <section className="section volunteer">
        <div className="container volunteer__inner">
          <div className="volunteer__copy">
            <p className="eyebrow">{v.teamsEyebrow}</p>
            <h2 className="section__title">{v.teamsTitle}</h2>
            <p>{v.teamsText}</p>
            {next && (
              <p>
                <Link href={`/outreaches/${next.slug}`}>{fill(v.nextIs, { title: next.title, date: formatDate(next.startsAt, locale) })}</Link>
              </p>
            )}
          </div>
          <TeamsList teams={teams} />
        </div>
      </section>
      <Steps eyebrow={v.howEyebrow} title={v.howTitle} items={v.how} />
    </>
  );
}
