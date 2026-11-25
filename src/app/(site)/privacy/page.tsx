import { PageHero } from "@/components/sections";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { PRIVACY_EMAIL, SITE_URL } from "@/lib/site";

export const generateMetadata = () => pageMetadata("privacy");

const Mail = () => <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>;
const Ndpc = () => (
  <a href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer">
    ndpc.gov.ng
  </a>
);

// The church's Privacy & Data Usage Policy, as supplied (effective November 2026).
// The wording is the church's: change it only from a revised policy document.
export default async function PrivacyPage() {
  const { m } = await getI18n();
  const p = m.privacy;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} />
      <section className="section">
        <div className="container policy">
          {p.languageNote && <p className="policy__card">{p.languageNote}</p>}
          <p className="policy__meta" lang="en">
            Healing &amp; Hope Bridge, an outreach of Church of God Mission Int&rsquo;l, Living Springs, Sangotedo, Lagos
            <br />
            <strong>Effective date:</strong> November 2026 | <strong>Last reviewed:</strong> November 2026
          </p>

          <div className="policy__body" lang="en">
            <p className="policy__part">Part One</p>
            <h2 className="policy__title" id="privacy-policy">
              Privacy Policy
            </h2>

            <h3 className="policy__heading">1. Who We Are</h3>
            <p>
              Healing &amp; Hope Bridge (<strong>&ldquo;HHB&rdquo;</strong>, <strong>&ldquo;we&rdquo;</strong>, <strong>&ldquo;us&rdquo;</strong>, or <strong>&ldquo;our&rdquo;</strong>) is a community welfare and health outreach initiative of Church of God Mission
              International, Living Springs, Sangotedo, Lagos, Nigeria. We operate the website at <a href={SITE_URL}>{SITE_URL.replace(/^https?:\/\//, "")}</a> (the <strong>&ldquo;Site&rdquo;</strong>).
            </p>
            <p>
              For the purposes of Nigeria&rsquo;s Data Protection Act 2023 and the Nigeria Data Protection Regulation (NDPR), HHB is the <strong>Data Controller</strong> of personal information collected through this Site.
            </p>

            <h3 className="policy__heading">2. Personal Information We Collect</h3>
            <p>We collect only the information you voluntarily provide to us:</p>
            <ul className="policy__list">
              <li>
                <strong>Full name</strong> (required): when you fill in our &ldquo;Get Involved&rdquo; form or our &ldquo;Stay in touch&rdquo; sign-up
              </li>
              <li>
                <strong>Phone number</strong> (required): for follow-up contact about outreach events
              </li>
              <li>
                <strong>Email address</strong> (optional): if you choose to provide it for event photo notifications or general communication
              </li>
              <li>
                <strong>Expressed interest / consent preference</strong>: your opt-in tick-box selection indicating willingness to hear from us about future outreaches
              </li>
            </ul>
            <p>
              We do <strong>not</strong> collect payment card details, national identity numbers, medical records, or any other sensitive personal data through this Site. Health screenings and blood donation activities take place in person; any
              data collected at those events is governed by separate in-person consent processes.
            </p>

            <h3 className="policy__heading">3. How We Collect Information</h3>
            <ul className="policy__list">
              <li>
                <strong>Directly from you</strong>: via the &ldquo;Get Involved&rdquo; form and the &ldquo;Stay in touch&rdquo; sign-up widget
              </li>
              <li>
                <strong>Automatically</strong>: standard web-server logs may capture your IP address, browser type, and pages visited. If we use third-party widgets (such as event countdown timers or calendar integrations), those services may
                also set cookies or collect anonymous usage data subject to their own privacy policies
              </li>
            </ul>

            <h3 className="policy__heading">4. Legal Basis for Processing</h3>
            <p>Under the NDPR, we rely on the following lawful basis:</p>
            <ul className="policy__list">
              <li>
                <strong>Consent</strong>: you tick an opt-in checkbox before we may contact you about future outreaches or send you event photo notifications. You may withdraw consent at any time (see Section 7)
              </li>
              <li>
                <strong>Legitimate interest</strong>: routine server logging necessary to maintain website security and performance
              </li>
            </ul>

            <h3 className="policy__heading">5. How We Use Your Information</h3>
            <p>We use the personal information you share with us solely for:</p>
            <ul className="policy__list">
              <li>Sending you updates and invitations about upcoming Healing &amp; Hope Bridge outreach events, health screenings, and blood donation drives</li>
              <li>Notifying you when photos from events you attended (or expressed interest in) become available</li>
              <li>Co-ordinating volunteers and donor engagement</li>
              <li>Responding to enquiries you send us</li>
              <li>Maintaining the security and performance of the Site</li>
            </ul>
            <p>
              We do <strong>not</strong> use your information for automated decision-making, profiling, or marketing unrelated to HHB activities.
            </p>

            <h3 className="policy__heading">6. Sharing Your Information</h3>
            <p>We do not sell, rent, or trade your personal information. We may share it only in the following limited circumstances:</p>
            <ul className="policy__list">
              <li>
                <strong>Church of God Mission Int&rsquo;l, Living Springs</strong>: as the parent body of HHB, relevant staff may access data to co-ordinate outreach logistics
              </li>
              <li>
                <strong>Service providers</strong>: if we use trusted third-party tools (e.g., email or messaging platforms) to communicate with you, they receive only the data necessary to deliver that service and are required to protect it
              </li>
              <li>
                <strong>Legal obligation</strong>: if we are required by Nigerian law or a lawful court order to disclose information
              </li>
            </ul>

            <h3 className="policy__heading">7. Your Rights Under the NDPR</h3>
            <p>As a data subject under Nigerian law, you have the right to:</p>
            <ul className="policy__list">
              <li>
                <strong>Access</strong>: request a copy of the personal data we hold about you
              </li>
              <li>
                <strong>Correction</strong>: ask us to correct inaccurate or incomplete data
              </li>
              <li>
                <strong>Erasure</strong>: ask us to delete your data where there is no compelling reason to continue processing it
              </li>
              <li>
                <strong>Withdrawal of consent</strong>: opt out of communications at any time by contacting us (see Section 10) or by clicking the unsubscribe link in any message we send you
              </li>
              <li>
                <strong>Objection</strong>: object to our processing in certain circumstances
              </li>
              <li>
                <strong>Complaint</strong>: lodge a complaint with the Nigeria Data Protection Commission (NDPC) at <Ndpc />
              </li>
            </ul>
            <p>
              We will respond to any rights request within <strong>30 days</strong> of receipt.
            </p>

            <h3 className="policy__heading">8. International Visitors</h3>
            <p>
              Our Site includes a French-language option and may be visited by people outside Nigeria. If you are located outside Nigeria, please note that your information is processed and stored in Nigeria and is subject to Nigerian
              data-protection law. By submitting your information, you consent to this transfer.
            </p>

            <h3 className="policy__heading">9. Children&rsquo;s Privacy</h3>
            <p>
              Our Site and online forms are not directed at children under 18. We do not knowingly collect personal information from minors through the Site. Where minors participate in outreach events, parental or guardian consent is obtained
              in person.
            </p>

            <h3 className="policy__heading">10. Contact Us</h3>
            <p className="policy__card">
              <strong>Data Controller Contact</strong>
              <br />
              Healing &amp; Hope Bridge
              <br />
              Church of God Mission Int&rsquo;l, Living Springs
              <br />
              Sangotedo, Lagos, Nigeria
              <br />
              Email: <Mail />
            </p>

            <h3 className="policy__heading">11. Changes to This Policy</h3>
            <p>We may update this Privacy Policy from time to time. The effective date at the top of this page will reflect the most recent revision. Continued use of the Site after any update constitutes acceptance of the revised policy.</p>

            <p className="policy__part">Part Two</p>
            <h2 className="policy__title" id="data-usage-policy">
              Data Usage Policy
            </h2>
            <p>
              This Data Usage Policy provides additional detail on how Healing &amp; Hope Bridge handles the information you share with us, including what we store, for how long, and what choices you have. It should be read together with our
              Privacy Policy above.
            </p>

            <h3 className="policy__heading">1. Data We Hold and Why</h3>
            <div className="policy__wrap">
              <table className="policy__table">
                <thead>
                  <tr>
                    <th>Data item</th>
                    <th>Purpose</th>
                    <th>Required?</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Full name</td>
                    <td>Personalise contact; identify participants for in-person co-ordination</td>
                    <td>Yes</td>
                  </tr>
                  <tr>
                    <td>Phone number</td>
                    <td>SMS/call follow-up about outreach dates, locations, and logistics</td>
                    <td>Yes</td>
                  </tr>
                  <tr>
                    <td>Email address</td>
                    <td>Event photo notifications; email newsletters about HHB activities</td>
                    <td>No (optional)</td>
                  </tr>
                  <tr>
                    <td>Consent preference</td>
                    <td>Record of your opt-in for future contact; required by NDPR</td>
                    <td>Yes (if contacting you)</td>
                  </tr>
                  <tr>
                    <td>Server / access logs</td>
                    <td>Website security; diagnosing technical errors</td>
                    <td>Automatic</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="policy__heading">2. How Long We Keep Your Data</h3>
            <ul className="policy__list">
              <li>
                <strong>Contact and consent records</strong>: retained for as long as you remain on our outreach contact list, or until you withdraw consent. After withdrawal or erasure request, records are deleted within <strong>30 days</strong>
              </li>
              <li>
                <strong>Inactive records</strong>: if we have had no contact with you and you have not engaged with any HHB communication for <strong>3 years</strong>, we will delete or anonymise your record
              </li>
              <li>
                <strong>Server logs</strong>: typically overwritten or deleted within <strong>90 days</strong>
              </li>
              <li>We do not archive personal data beyond these periods unless required to do so by Nigerian law</li>
            </ul>

            <h3 className="policy__heading">3. Security Measures</h3>
            <p>We take reasonable steps to protect the personal information we hold, including:</p>
            <ul className="policy__list">
              <li>HTTPS encryption for all data transmitted through the Site</li>
              <li>Restricting access to contact lists to authorised HHB co-ordinators only</li>
              <li>Using reputable service providers (messaging platforms, website hosting) that maintain their own security controls</li>
            </ul>
            <p>
              No internet transmission is completely secure. If you believe your information has been compromised, please contact us immediately at <Mail />.
            </p>

            <h3 className="policy__heading">4. Cookies and Third-Party Widgets</h3>
            <p>
              Our Site may use cookies or similar technologies to remember your language preference (English / French). Third-party widgets embedded in the Site, such as event countdown timers or calendar-add integrations, may also set cookies
              or collect anonymous usage data. We do not control these third-party technologies; please review the privacy notices of any external services you interact with on the Site.
            </p>
            <p>You may configure your browser to block or delete cookies; doing so may affect some Site features (such as language preference).</p>

            <h3 className="policy__heading">5. What We Do Not Do</h3>
            <ul className="policy__list">
              <li>We do not sell, rent, or share your personal data with commercial advertisers</li>
              <li>We do not use your data for automated profiling or automated decision-making</li>
              <li>We do not send unsolicited messages to anyone who has not opted in</li>
              <li>We do not collect payment information through this Site</li>
            </ul>

            <h3 className="policy__heading">6. Exercising Your Data Rights</h3>
            <p>To request access, correction, erasure, or to withdraw your consent, contact us at:</p>
            <p className="policy__card">
              <strong>Data Rights Requests</strong>
              <br />
              Email: <Mail />
              <br />
              Subject line: <em>Data Rights Request — [your name]</em>
            </p>
            <p>
              We will acknowledge your request within <strong>5 working days</strong> and fulfil it within <strong>30 days</strong>. No fee is charged for a first request; we reserve the right to charge a reasonable administrative fee for
              manifestly unfounded or excessive requests, in accordance with the NDPR.
            </p>

            <h3 className="policy__heading">7. Complaints</h3>
            <p>If you are not satisfied with how we have handled your data, you have the right to complain to the Nigeria Data Protection Commission (NDPC):</p>
            <ul className="policy__list">
              <li>
                Website: <Ndpc />
              </li>
              <li>
                Email: <a href="mailto:info@ndpc.gov.ng">info@ndpc.gov.ng</a>
              </li>
            </ul>

            <h3 className="policy__heading">8. Updates to This Policy</h3>
            <p>We review this Data Usage Policy at least once a year and whenever there is a significant change to our data-handling practices. The effective date at the top of this document will be updated accordingly.</p>

            <p className="policy__foot">
              © 2026 Healing &amp; Hope Bridge, Church of God Mission Int&rsquo;l, Living Springs, Sangotedo, Lagos, Nigeria
              <br />
              For questions about this policy, email <Mail />
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
