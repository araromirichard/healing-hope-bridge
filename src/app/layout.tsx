import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { getI18n } from "@/lib/i18n/server";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "@/styles/globals.scss";

const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-barlow" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["700"], variable: "--font-cormorant" });

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: m.meta.siteTitle, template: `%s | ${SITE_NAME}` },
    description: m.meta.siteDescription,
    icons: { icon: "/favicon.svg" },
    openGraph: { siteName: SITE_NAME, type: "website", images: ["/flyer.jpg"] },
  };
}

export const viewport: Viewport = { themeColor: "#b3121b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  return (
    <html lang={locale} className={`${barlow.variable} ${jakarta.variable} ${cormorant.variable}`}>
      <body>{children}</body>
    </html>
  );
}
