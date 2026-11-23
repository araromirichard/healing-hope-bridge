import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { ShareButton } from "@/components/ShareButton";
import { db } from "@/lib/db";
import { formatDate, formatTime } from "@/lib/format";
import { getNextOutreach } from "@/lib/outreach";
import { normaliseReference } from "@/lib/reference";
import { getSettings, hasBankDetails } from "@/lib/settings";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function ThanksPage({ params }: { params: Promise<{ reference: string }> }) {
  const reference = normaliseReference((await params).reference);
  if (!reference) notFound();

  const person = await db.person.findUnique({
    where: { reference },
    include: { volunteer: true, gifts: { where: { status: "PLEDGED" } }, participations: true },
  });
  if (!person) notFound();

  const [next, settings] = await Promise.all([getNextOutreach(), getSettings()]);
  const participation = next ? person.participations.find((p) => p.outreachId === next.id) : undefined;
  const gave = (category: string) => person.gifts.some((g) => g.category === category);
  const goods = gave("FOOD") || gave("CLOTHES");

  // Only the first name is shown: this page can be opened by anyone with the link.
  const firstName = person.fullName.split(" ")[0];

  return (
    <section className="section thanks">
      <div className="container thanks__inner">
        <p className="eyebrow">You’re in</p>
        <h1 className="section__title">Thank you, {firstName}.</h1>
        <p className="section__intro">We have your details, and the team will be in touch. Keep your reference: you may be asked for it at the desk.</p>

        <p className="thanks__reference">
          <span className="thanks__reference-label">Your reference</span>
          <span className="thanks__reference-code">{person.reference}</span>
        </p>

        <div className="thanks__steps">
          {participation?.isDonor && next && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">Giving blood</h2>
              <p>
                {formatDate(next.startsAt)}, from {formatTime(next.startsAt)} at {next.venueName}.
              </p>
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
              <h2 className="thanks__step-title">Volunteering</h2>
              <p>A coordinator will confirm your team and what to expect{next ? ` before ${formatDate(next.startsAt)}` : " ahead of the next outreach"}.</p>
            </div>
          )}
          {goods && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">Food and clothes</h2>
              <p>{next?.dropOffInfo ?? "The team will let you know where and when to bring your items."}</p>
            </div>
          )}
          {gave("CASH") && (
            <div className="thanks__step">
              <h2 className="thanks__step-title">Giving cash</h2>
              {hasBankDetails(settings) ? (
                <p>
                  {settings.bankAccountName}, {settings.bankName}: <strong>{settings.bankAccountNumber}</strong>{" "}
                  <CopyButton value={settings.bankAccountNumber} />
                  {settings.bankNarration && (
                    <>
                      <br />
                      Narration: {settings.bankNarration}
                    </>
                  )}
                </p>
              ) : (
                <p>Account details will be sent to you by the team.</p>
              )}
            </div>
          )}
        </div>

        <div className="page-hero__actions">
          {next && participation && (
            <a className="button button--primary" href={`/outreaches/${next.slug}/calendar`}>
              Add to calendar
            </a>
          )}
          <ShareButton label="Invite a friend" text="Join me at Healing & Hope Bridge: health checks, blood donation, counselling and welfare support for our community." />
          <Link className="button button--ghost" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}
