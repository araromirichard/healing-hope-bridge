import { EnquiryForm } from "@/components/EnquiryForm";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";
import { getSettings } from "@/lib/settings";
import { CHURCH_NAME } from "@/lib/site";

export const generateMetadata = () => pageMetadata("contact");

export default async function ContactPage() {
  const [s, { m }] = await Promise.all([getSettings(), getI18n()]);
  const c = m.contact;
  const whatsapp = s.contactWhatsapp.replace(/\D/g, "");
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">{c.eyebrow}</p>
          <h1 className="section__title">{c.title}</h1>
          <p>{c.intro}</p>
          <dl className="contact__list">
            <div>
              <dt>{c.findUs}</dt>
              <dd>
                {CHURCH_NAME}
                <br />
                Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos
              </dd>
            </div>
            {s.contactPhone && (
              <div>
                <dt>{c.phone}</dt>
                <dd>
                  <a href={`tel:${s.contactPhone.replace(/\s/g, "")}`}>{s.contactPhone}</a>
                </dd>
              </div>
            )}
            {whatsapp && (
              <div>
                <dt>{c.whatsapp}</dt>
                <dd>
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
                    {s.contactWhatsapp}
                  </a>
                </dd>
              </div>
            )}
            {s.contactEmail && (
              <div>
                <dt>{c.email}</dt>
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
