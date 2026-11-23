import Link from "next/link";
import { PageHero } from "@/components/sections";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { CHURCH_NAME } from "@/lib/site";

export const generateMetadata = () => pageMetadata("privacy");

// Draft wording, in both languages. To be reviewed by the church before launch.
export default async function PrivacyPage() {
  const { m } = await getI18n();
  const p = m.privacy;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} />
      <section className="section">
        <div className="container prose">
          <p>{fill(p.intro, { church: CHURCH_NAME })}</p>
          <h2>{p.collectTitle}</h2>
          <ul>
            {p.collect.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h2>{p.notTitle}</h2>
          <ul>
            {p.not.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h2>{p.useTitle}</h2>
          <p>{p.use}</p>
          <h2>{p.whoTitle}</h2>
          <p>{p.who}</p>
          <h2>{p.choicesTitle}</h2>
          <p>
            {p.choicesA} <Link href="/contact">{p.choicesLink}</Link> {p.choicesB}
          </p>
        </div>
      </section>
    </>
  );
}
