export const SITE_NAME = "Healing & Hope Bridge";
export const CHURCH_NAME = "Church of God Mission Int’l, Living Springs";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100").replace(/\/$/, "");
export const TIME_ZONE = "Africa/Lagos";

// Labels come from the messages file, by key (see lib/i18n).
export const NAV_LINKS = [
  { href: "/about", key: "about" },
  { href: "/what-we-do", key: "whatWeDo" },
  { href: "/outreaches", key: "outreaches" },
  { href: "/give", key: "give" },
  { href: "/volunteer", key: "volunteer" },
  { href: "/impact", key: "impact" },
] as const;
