import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections";
import { CHURCH_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy notice" };

// Draft wording. To be reviewed by the church before launch.
export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Privacy" title="How we look after your details." />
      <section className="section">
        <div className="container prose">
          <p>
            Healing &amp; Hope Bridge is an outreach of {CHURCH_NAME}. This notice explains what we collect through this website and why, in line
            with the Nigeria Data Protection Act 2023.
          </p>
          <h2>What we collect</h2>
          <ul>
            <li>Your name and phone number, and your email if you choose to give it.</li>
            <li>How you would like to take part: giving blood, volunteering, or giving food, clothes or cash.</li>
            <li>Your blood group, only if you tell us, when you pledge to give blood.</li>
            <li>For volunteers: your preferred team and, for health professionals, your field.</li>
          </ul>
          <h2>What we do not collect</h2>
          <ul>
            <li>We do not record who attends a health check, a breast examination or counselling.</li>
            <li>We do not store screening results, examination findings or counselling notes. These stay with the medical team and counsellors.</li>
            <li>We never ask for card details on this website.</li>
          </ul>
          <h2>How we use it</h2>
          <p>
            To plan each outreach, to contact you about the outreach you signed up for, and to say thank you. We contact you about future
            outreaches only if you ticked that option.
          </p>
          <h2>Who can see it</h2>
          <p>Only members of the outreach team who need it, each with their own login. We do not sell or share your details.</p>
          <h2>Your choices</h2>
          <p>
            You can ask us to correct or delete your details, or to stop contacting you, at any time. <Link href="/contact">Contact the team</Link>{" "}
            and we will do so.
          </p>
        </div>
      </section>
    </>
  );
}
