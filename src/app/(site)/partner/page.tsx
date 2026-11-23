import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";

export const metadata: Metadata = {
  title: "Partner with us",
  description: "Support a Healing & Hope Bridge outreach as an organisation: funding, medical supplies, food, clothing or volunteers.",
};

export default function PartnerPage() {
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">Partner with us</p>
          <h1 className="section__title">Stand with the community.</h1>
          <p>
            Hospitals, clinics, businesses and organisations make each outreach possible: medical teams and supplies, food, clothing, funding, or
            staff who volunteer.
          </p>
          <p>Tell us how you would like to help and the outreach team will reply to you directly.</p>
        </div>
        <EnquiryForm kind="PARTNER" />
      </div>
    </section>
  );
}
