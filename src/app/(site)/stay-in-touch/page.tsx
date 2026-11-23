import type { Metadata } from "next";
import { SubscribeForm } from "@/components/SubscribeForm";

export const metadata: Metadata = {
  title: "Stay in touch",
  description: "Hear about the next Healing & Hope Bridge outreach.",
};

export default function StayInTouchPage() {
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">Stay in touch</p>
          <h1 className="section__title">Hear about the next outreach.</h1>
          <p>Leave a phone number or an email and we will let you know when the next outreach is announced. Nothing else, and you can ask us to stop at any time.</p>
        </div>
        <SubscribeForm />
      </div>
    </section>
  );
}
