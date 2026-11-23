import Link from "next/link";
import { I18nProvider } from "@/components/I18nProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { locale, m } = await getI18n();
  return (
    <I18nProvider locale={locale} messages={m}>
      <SiteHeader />
      <main id="main" className="section">
        <div className="container">
          <p className="eyebrow">{m.notFound.eyebrow}</p>
          <h1 className="section__title">{m.notFound.title}</h1>
          <p className="section__intro">{m.notFound.text}</p>
          <p className="page-hero__actions">
            <Link className="button button--primary" href="/">
              {m.notFound.cta}
            </Link>
          </p>
        </div>
      </main>
    </I18nProvider>
  );
}
