import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { Locale } from "./i18n/fill";

export type TitledText = { title: string; text: string };

/** Reads a JSON column holding [{ title, text }] defensively. */
export function titledList(value: Prisma.JsonValue | null | undefined): TitledText[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const { title, text } = item as Record<string, unknown>;
      if (typeof title === "string" && typeof text === "string") return [{ title, text }];
    }
    return [];
  });
}

/** The text fields that can have a French version, per kind of record. */
export const TRANSLATABLE = {
  area: ["name", "description"],
  team: ["name", "description"],
  service: ["name", "description", "audience"],
  outreach: ["title", "headline", "tagline", "description", "dropOffInfo", "reasons", "steps", "faq", "eligibility", "prepare"],
} as const;

const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * Returns the record with its French text swapped in, field by field, where a
 * French version exists. Anything not yet translated stays in English.
 */
export function localise<T extends { fr: Prisma.JsonValue | null }>(record: T, locale: Locale, fields: readonly string[]): T {
  const fr = record.fr;
  if (locale !== "fr" || !fr || typeof fr !== "object" || Array.isArray(fr)) return record;
  const out: Record<string, unknown> = { ...record };
  for (const field of fields) if (!isEmpty(fr[field])) out[field] = fr[field];
  return out as T;
}

const withServices = {
  services: { where: { isVisible: true }, orderBy: { order: "asc" }, include: { programmeArea: true } },
} satisfies Prisma.OutreachInclude;

export type OutreachWithServices = Prisma.OutreachGetPayload<{ include: typeof withServices }>;

function localiseOutreach<T extends OutreachWithServices>(outreach: T, locale: Locale): T {
  return {
    ...localise(outreach, locale, TRANSLATABLE.outreach),
    services: outreach.services.map((service) => ({
      ...localise(service, locale, TRANSLATABLE.service),
      programmeArea: service.programmeArea && localise(service.programmeArea, locale, TRANSLATABLE.area),
    })),
  };
}

const PUBLIC = { status: { in: ["PUBLISHED", "COMPLETED"] } } satisfies Prisma.OutreachWhereInput;

type Stat = { id: string; label: string; value: number };
const BLOOD_LABEL: Record<Locale, string> = { en: "Blood donations", fr: "Dons de sang" };

/**
 * The figures shown to the public for some outreaches: zeros left out, and the
 * blood donations recorded at Check-in added, unless a blood figure was
 * already entered by hand.
 */
async function withPublicStats<T extends { id: string; stats: Stat[] }>(outreaches: T[], locale: Locale): Promise<T[]> {
  if (outreaches.length === 0) return outreaches;
  const donated = await db.participation.groupBy({
    by: ["outreachId"],
    where: { outreachId: { in: outreaches.map((o) => o.id) }, isDonor: true, donationStatus: "DONATED" },
    _count: true,
  });
  const donatedBy = new Map(donated.map((d) => [d.outreachId, d._count]));
  return outreaches.map((o) => {
    const stats = o.stats.filter((s) => s.value > 0);
    const count = donatedBy.get(o.id) ?? 0;
    if (count > 0 && !stats.some((s) => /blood|sang/i.test(s.label))) stats.unshift({ id: `${o.id}-donated`, label: BLOOD_LABEL[locale], value: count } as T["stats"][number]);
    return { ...o, stats };
  });
}

/** Figures added up across every past outreach, by label, for the Impact page and the home page. */
export async function getImpactTotals(locale: Locale = "en") {
  const { past } = await getPublicOutreaches(locale);
  const withResults = past.filter((o) => o.stats.length > 0);
  const totals = new Map<string, number>();
  for (const outreach of withResults) for (const stat of outreach.stats) totals.set(stat.label, (totals.get(stat.label) ?? 0) + stat.value);
  return { withResults, totals: [...totals.entries()] };
}

/** The latest photos from past outreaches, for photo strips around the site. */
export async function getRecentPhotos(take = 4) {
  return db.galleryImage.findMany({
    where: { outreach: { ...PUBLIC, endsAt: { lt: new Date() } } },
    orderBy: [{ outreach: { startsAt: "desc" } }, { order: "asc" }],
    take,
    include: { outreach: { select: { slug: true, title: true } } },
  });
}

/** The outreach featured on the home page: the soonest one that has not ended. */
export async function getNextOutreach(locale: Locale = "en") {
  const outreach = await db.outreach.findFirst({
    where: { status: "PUBLISHED", endsAt: { gte: new Date() } },
    orderBy: { startsAt: "asc" },
    include: withServices,
  });
  return outreach && localiseOutreach(outreach, locale);
}

export async function getLatestPastOutreach(locale: Locale = "en") {
  const outreach = await db.outreach.findFirst({
    where: { ...PUBLIC, endsAt: { lt: new Date() } },
    orderBy: { startsAt: "desc" },
    include: { ...withServices, stats: { orderBy: { order: "asc" } } },
  });
  return outreach && (await withPublicStats([localiseOutreach(outreach, locale)], locale))[0];
}

export async function getOutreachBySlug(slug: string, locale: Locale = "en") {
  const outreach = await db.outreach.findFirst({
    where: { slug, ...PUBLIC },
    include: { ...withServices, stats: { orderBy: { order: "asc" } }, images: { orderBy: { order: "asc" } } },
  });
  return outreach && (await withPublicStats([localiseOutreach(outreach, locale)], locale))[0];
}

export async function getPublicOutreaches(locale: Locale = "en") {
  const now = new Date();
  const all = await withPublicStats(
    (await db.outreach.findMany({ where: PUBLIC, orderBy: { startsAt: "desc" }, include: { stats: { orderBy: { order: "asc" } } } })).map((o) => localise(o, locale, TRANSLATABLE.outreach)),
    locale,
  );
  return {
    upcoming: all.filter((o) => o.endsAt >= now).reverse(),
    past: all.filter((o) => o.endsAt < now),
  };
}

export const getProgrammeAreas = async (locale: Locale = "en") =>
  (await db.programmeArea.findMany({ orderBy: { order: "asc" } })).map((area) => localise(area, locale, TRANSLATABLE.area));

/** The teams visitors can join. Teams kept off the site are only for the dashboard. */
export const getVolunteerTeams = async (locale: Locale = "en") =>
  (await db.volunteerTeam.findMany({ where: { isPublic: true }, orderBy: { order: "asc" } })).map((team) => localise(team, locale, TRANSLATABLE.team));

export const isOver = (outreach: { endsAt: Date }, now = new Date()) => outreach.endsAt < now;
