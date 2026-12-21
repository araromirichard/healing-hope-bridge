import { db } from "./db";

/** Places on the public site a photo can be shown, besides each What we do area. */
export const FIXED_PLACES = [
  ["home", "Home page: photos section"],
  ["about", "Home page About section, and the About page"],
  ["volunteer", "Volunteer and Get involved pages"],
  ["give", "Give page"],
  ["impact", "Impact page"],
] as const;

export const areaPlace = (slug: string) => `area:${slug}`;

/** Every place, with its label, for the dashboard's "Show on the website" choices. */
export async function photoPlaces(): Promise<[string, string][]> {
  const areas = await db.programmeArea.findMany({ orderBy: { order: "asc" }, select: { slug: true, name: true } });
  return [...FIXED_PLACES.map(([place, label]) => [place, label] as [string, string]), ...areas.map((a) => [areaPlace(a.slug), `What we do: ${a.name} card`] as [string, string])];
}

// Photos uploaded for a draft outreach stay off the site.
const visible = { mimeType: { startsWith: "image/" }, OR: [{ outreachId: null }, { outreach: { status: { in: ["PUBLISHED" as const, "COMPLETED" as const] } } }] };

/** Photos chosen for one place, oldest first. */
export function getPlacePhotos(place: string, take: number) {
  return db.asset.findMany({ where: { ...visible, showOn: { has: place } }, orderBy: { createdAt: "asc" }, take, select: { id: true, url: true, caption: true } });
}

/** One photo per What we do area, by area slug, where one has been chosen. */
export async function getAreaPhotos() {
  const photos = await db.asset.findMany({ where: { ...visible, showOn: { hasSome: (await db.programmeArea.findMany({ select: { slug: true } })).map((a) => areaPlace(a.slug)) } }, orderBy: { createdAt: "asc" }, select: { url: true, caption: true, showOn: true } });
  const bySlug = new Map<string, { url: string; caption: string | null }>();
  for (const photo of photos) for (const place of photo.showOn) if (place.startsWith("area:") && !bySlug.has(place.slice(5))) bySlug.set(place.slice(5), { url: photo.url, caption: photo.caption });
  return bySlug;
}
