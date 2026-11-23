import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "@/styles/globals.scss";

const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-barlow" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["700"], variable: "--font-cormorant" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | Community welfare outreach`, template: `%s | ${SITE_NAME}` },
  description:
    "Healing & Hope Bridge is the ongoing community welfare outreach of Church of God Mission Int'l, Living Springs, Sangotedo, Lagos: health checks, blood donation, counselling, and food and clothing for families.",
  icons: { icon: "/favicon.svg" },
  openGraph: { siteName: SITE_NAME, type: "website", images: ["/flyer.jpg"] },
};

export const viewport: Viewport = { themeColor: "#b3121b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${jakarta.variable} ${cormorant.variable}`}>
      <body>{children}</body>
    </html>
  );
}
