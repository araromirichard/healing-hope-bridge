import Link from "next/link";
import { PhotoStrip } from "@/components/PhotoStrip";
import { CopyButton } from "@/components/CopyButton";
import { GiveGrid, PageHero } from "@/components/sections";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getLatestPastOutreach, getNextOutreach } from "@/lib/outreach";
import { getSettings, hasBankDetails } from "@/lib/settings";

export const generateMetadata = () => pageMetadata("give");

export default async function GivePage() {
  const { locale, m } = await getI18n();
  const g = m.give;
  const [settings, next] = await Promise.all([getSettings(), getNextOutreach(locale)]);
  const dropOffInfo = (next ?? (await getLatestPastOutreach(locale)))?.dropOffInfo;
  const needed = settings.mostNeededItems.split("\n").map((line) => line.trim()).filter(Boolean);

  return (
    <>
      <PageHero eyebrow={g.eyebrow} title={g.heroTitle} lead={g.heroLead} />
      <PhotoStrip place="give" fallback={false} />
      <section className="section give">
        <div className="container">
          <GiveGrid settings={settings} dropOffInfo={dropOffInfo} m={m} />
          {needed.length > 0 && (
            <div className="give__needed">
              <h2 className="give__needed-title">{g.needed}</h2>
              <ul className="prepare__list">
                {needed.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="section" id="cash">
        <div className="container bank">
          <div>
            <p className="eyebrow">{g.bankEyebrow}</p>
            <h2 className="section__title">{g.bankTitle}</h2>
            <p className="section__intro">{g.bankIntro}</p>
          </div>
          {hasBankDetails(settings) ? (
            <div className="bank__card">
              <dl className="bank__list">
                <div className="bank__row">
                  <dt>{g.accountName}</dt>
                  <dd>{settings.bankAccountName}</dd>
                </div>
                <div className="bank__row">
                  <dt>{g.bank}</dt>
                  <dd>{settings.bankName}</dd>
                </div>
                <div className="bank__row">
                  <dt>{g.accountNumber}</dt>
                  <dd className="bank__number">
                    {settings.bankAccountNumber} <CopyButton value={settings.bankAccountNumber} />
                  </dd>
                </div>
                {settings.bankNarration && (
                  <div className="bank__row">
                    <dt>{g.narration}</dt>
                    <dd>{settings.bankNarration}</dd>
                  </div>
                )}
              </dl>
              <p className="bank__note">
                {g.sentGift} <Link href="/get-involved?intent=cash">{g.letUsKnow}</Link> {g.sayThanks}
              </p>
            </div>
          ) : (
            <div className="bank__card">
              <p className="notice notice--info">
                {g.soonA} <Link href="/get-involved?intent=cash">{g.soonLink}</Link> {g.soonB}
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
