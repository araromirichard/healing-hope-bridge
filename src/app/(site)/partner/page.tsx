import { EnquiryForm } from "@/components/EnquiryForm";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";

export const generateMetadata = () => pageMetadata("partner");

export default async function PartnerPage() {
  const { m } = await getI18n();
  const p = m.partner;
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">{p.eyebrow}</p>
          <h1 className="section__title">{p.title}</h1>
          <p>{p.p1}</p>
          <p>{p.p2}</p>
        </div>
        <EnquiryForm kind="PARTNER" />
      </div>
    </section>
  );
}
