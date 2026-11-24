import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { ShareButton } from "@/components/ShareButton";
import { db } from "@/lib/db";
import { formatDate, formatTime } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getNextOutreach } from "@/lib/outreach";
import { normaliseReference } from "@/lib/reference";
import { getSettings, hasBankDetails } from "@/lib/settings";

export const generateMetadata = () => pageMetadata("thanks", { robots: { index: false } });

export default async function ThanksPage({ params }: { params: Promise<{ reference: string }> }) {
  const reference = normaliseReference((await params).reference);
  if (!reference) notFound();

  const person = await db.person.findUnique({
    where: { reference },
    include: { volunteer: true, gifts: { where: { status: "PLEDGED" } }, participations: true },
  });
  if (!person) notFound();

  const { locale, m } = await getI18n();
  const t = m.thanks;
  const [next, settings] = await Promise.all([getNextOutreach(locale), getSettings()]);
  const participation = next ? person.participations.find((p) => p.outreachId === next.id) : undefined;
  const gave = (category: string) => person.gifts.some((g) => g.category === category);
  const goods = gave("FOOD") || gave("CLOTHES");

  // Only the first name is shown: this page can be opened by anyone with the link.
  const firstName = person.fullName.split(" ")[0];

  return (
    <section className="section thanks">
      <div className="container thanks__inner">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="section__title">{fill(t.title, { name: firstName })}</h1>
        <p className="section__intro">{t.intro}</p>

        <p className="thanks__reference">
          <span className="thanks__reference-label">{t.reference}</span>
          <span className="thanks__reference-code">{person.reference}</span>
        </p>
        {participation?.isDonor && participation.donorNumber && (
          <p className="thanks__reference thanks__reference--donor">
            <span className="thanks__reference-label">{t.donorNumber}</span>
            <span className="thanks__reference-code">{participation.donorNumber}</span>
            <span className="thanks__reference-hint">{t.donorNumberHint}</span>
          </p>
        )}

        <div className="thanks__steps">
          {participation?.isDonor && next && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">{t.blood}</h2>
              <p>{fill(t.bloodWhen, { date: formatDate(next.startsAt, locale), time: formatTime(next.startsAt, locale), venue: next.venueName })}</p>
              {next.prepare.length > 0 && (
                <ul className="prepare__list">
                  {next.prepare.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {person.volunteer && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">{t.volunteering}</h2>
              <p>{next ? fill(t.volBefore, { date: formatDate(next.startsAt, locale) }) : t.volLater}</p>
            </div>
          )}
          {goods && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">{t.goods}</h2>
              <p>{next?.dropOffInfo ?? t.goodsLater}</p>
            </div>
          )}
          {gave("CASH") && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">{t.cash}</h2>
              {hasBankDetails(settings) ? (
                <p>
                  {settings.bankAccountName}, {settings.bankName}: <strong>{settings.bankAccountNumber}</strong> <CopyButton value={settings.bankAccountNumber} />
                  {settings.bankNarration && (
                    <>
                      <br />
                      {fill(t.narration, { text: settings.bankNarration })}
                    </>
                  )}
                </p>
              ) : (
                <p>{t.cashLater}</p>
              )}
            </div>
          )}
        </div>

        <div className="page-hero__actions">
          {next && participation && (
            <a className="button button--primary" href={`/outreaches/${next.slug}/calendar`}>
              {m.common.addToCalendar}
            </a>
          )}
          <ShareButton label={m.common.invite} text={t.inviteText} />
          <Link className="button button--ghost" href="/">
            {m.common.backHome}
          </Link>
        </div>
      </div>
    </section>
  );
}
