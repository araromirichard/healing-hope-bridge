import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/about", "/what-we-do", "/outreaches", "/give", "/volunteer", "/impact", "/get-involved", "/partner", "/contact", "/privacy"];
  const outreaches = await db.outreach.findMany({
    where: { status: { in: ["PUBLISHED", "COMPLETED"] } },
    select: { slug: true, updatedAt: true },
  });
  return [
    ...pages.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...outreaches.map((o) => ({ url: `${SITE_URL}/outreaches/${o.slug}`, lastModified: o.updatedAt })),
  ];
}
