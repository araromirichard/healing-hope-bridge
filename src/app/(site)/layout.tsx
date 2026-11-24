import { cookies } from "next/headers";
import { I18nProvider } from "@/components/I18nProvider";
import { PrivacyNotice } from "@/components/PrivacyNotice";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getI18n } from "@/lib/i18n/server";
import { PRIVACY_COOKIE } from "@/lib/site";

// Public pages read live data (next outreach, settings) and the visitor's language, so they render per request.
export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { locale, m } = await getI18n();
  const seenPrivacy = (await cookies()).has(PRIVACY_COOKIE);
  return (
    <I18nProvider locale={locale} messages={m}>
      <a className="skip-link" href="#main">
        {m.nav.skip}
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      {!seenPrivacy && <PrivacyNotice />}
    </I18nProvider>
  );
}
