export const SITE_NAME = "Healing & Hope Bridge";
export const CHURCH_NAME = "Church of God Mission Int’l, Living Springs";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100").replace(/\/$/, "");
export const TIME_ZONE = "Africa/Lagos";

export const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/what-we-do", label: "What we do" },
  { href: "/outreaches", label: "Outreaches" },
  { href: "/give", label: "Ways to give" },
  { href: "/volunteer", label: "Volunteer" },
  { href: "/impact", label: "Impact" },
] as const;
