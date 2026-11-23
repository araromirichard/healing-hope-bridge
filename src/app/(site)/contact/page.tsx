import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { getSettings } from "@/lib/settings";
import { CHURCH_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with the Healing & Hope Bridge team." };

export default async function ContactPage() {
  const s = await getSettings();
  const whatsapp = s.contactWhatsapp.replace(/\D/g, "");
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">Contact</p>
          <h1 className="section__title">Talk to the team.</h1>
          <p>Questions about an outreach, giving or volunteering? Send a message and someone from the outreach team will reply.</p>
          <dl className="contact__list">
            <div>
              <dt>Find us</dt>
              <dd>
                {CHURCH_NAME}
                <br />
                Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos
              </dd>
            </div>
            {s.contactPhone && (
              <div>
                <dt>Phone</dt>
                <dd>
                  <a href={`tel:${s.contactPhone.replace(/\s/g, "")}`}>{s.contactPhone}</a>
                </dd>
              </div>
            )}
            {whatsapp && (
              <div>
                <dt>WhatsApp</dt>
                <dd>
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
                    {s.contactWhatsapp}
                  </a>
                </dd>
              </div>
            )}
            {s.contactEmail && (
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a>
                </dd>
              </div>
            )}
          </dl>
        </div>
        <EnquiryForm kind="CONTACT" />
      </div>
    </section>
  );
}
