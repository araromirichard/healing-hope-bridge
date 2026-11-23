import { SubscribeForm } from "@/components/SubscribeForm";
import { pageMetadata } from "@/lib/i18n/meta";
import { getI18n } from "@/lib/i18n/server";

export const generateMetadata = () => pageMetadata("stay");

export default async function StayInTouchPage() {
  const { m } = await getI18n();
  const s = m.stay;
  return (
    <section className="section pledge">
      <div className="container pledge__inner">
        <div className="pledge__copy">
          <p className="eyebrow">{s.eyebrow}</p>
          <h1 className="section__title">{s.title}</h1>
          <p>{s.intro}</p>
        </div>
        <SubscribeForm />
      </div>
    </section>
  );
}
