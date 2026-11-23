import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { GiveGrid, PageHero } from "@/components/sections";
import { getLatestPastOutreach, getNextOutreach } from "@/lib/outreach";
import { getSettings, hasBankDetails } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Ways to give",
  description: "Give blood, food items, clothes or cash to Healing & Hope Bridge.",
};

export default async function GivePage() {
  const [settings, next] = await Promise.all([getSettings(), getNextOutreach()]);
  const dropOffInfo = (next ?? (await getLatestPastOutreach()))?.dropOffInfo;
  const needed = settings.mostNeededItems.split("\n").map((line) => line.trim()).filter(Boolean);

  return (
    <>
      <PageHero
        eyebrow="Ways to give"
        title="Not everyone can give blood. Everyone can give something."
        lead="Giving is open all year. What you give goes to patients, families and neighbours through each outreach."
      />
      <section className="section give">
        <div className="container">
          <GiveGrid settings={settings} dropOffInfo={dropOffInfo} />
          {needed.length > 0 && (
            <div className="give__needed">
              <h2 className="give__needed-title">Most needed right now</h2>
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
            <p className="eyebrow">Give cash</p>
            <h2 className="section__title">By bank transfer.</h2>
            <p className="section__intro">
              Cash gifts help cover medical supplies and welfare packs. Please send only to the account shown on this page, and use the narration
              so your gift reaches the outreach.
            </p>
          </div>
          {hasBankDetails(settings) ? (
            <div className="bank__card">
              <dl className="bank__list">
                <div className="bank__row">
                  <dt>Account name</dt>
                  <dd>{settings.bankAccountName}</dd>
                </div>
                <div className="bank__row">
                  <dt>Bank</dt>
                  <dd>{settings.bankName}</dd>
                </div>
                <div className="bank__row">
                  <dt>Account number</dt>
                  <dd className="bank__number">
                    {settings.bankAccountNumber} <CopyButton value={settings.bankAccountNumber} />
                  </dd>
                </div>
                {settings.bankNarration && (
                  <div className="bank__row">
                    <dt>Narration</dt>
                    <dd>{settings.bankNarration}</dd>
                  </div>
                )}
              </dl>
              <p className="bank__note">
                Sent a gift? <Link href="/get-involved?intent=cash">Let us know</Link> so the team can say thank you.
              </p>
            </div>
          ) : (
            <div className="bank__card">
              <p className="notice notice--info">
                Account details will be published here soon. In the meantime you can <Link href="/get-involved?intent=cash">pledge a gift</Link> and
                the team will be in touch.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
