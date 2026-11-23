import type { Prisma } from "@prisma/client";
import { db } from "./db";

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

const withServices = {
  services: { where: { isVisible: true }, orderBy: { order: "asc" }, include: { programmeArea: true } },
} satisfies Prisma.OutreachInclude;

export type OutreachWithServices = Prisma.OutreachGetPayload<{ include: typeof withServices }>;

const PUBLIC = { status: { in: ["PUBLISHED", "COMPLETED"] } } satisfies Prisma.OutreachWhereInput;

/** The outreach featured on the home page: the soonest one that has not ended. */
export function getNextOutreach(now = new Date()) {
  return db.outreach.findFirst({
    where: { status: "PUBLISHED", endsAt: { gte: now } },
    orderBy: { startsAt: "asc" },
    include: withServices,
  });
}

export function getLatestPastOutreach(now = new Date()) {
  return db.outreach.findFirst({
    where: { ...PUBLIC, endsAt: { lt: now } },
    orderBy: { startsAt: "desc" },
    include: { ...withServices, stats: { orderBy: { order: "asc" } } },
  });
}

export function getOutreachBySlug(slug: string) {
  return db.outreach.findFirst({
    where: { slug, ...PUBLIC },
    include: { ...withServices, stats: { orderBy: { order: "asc" } }, images: { orderBy: { order: "asc" } } },
  });
}

export async function getPublicOutreaches(now = new Date()) {
  const all = await db.outreach.findMany({ where: PUBLIC, orderBy: { startsAt: "desc" }, include: { stats: { orderBy: { order: "asc" } } } });
  return {
    upcoming: all.filter((o) => o.endsAt >= now).reverse(),
    past: all.filter((o) => o.endsAt < now),
  };
}

export const getProgrammeAreas = () => db.programmeArea.findMany({ orderBy: { order: "asc" } });
export const getVolunteerTeams = () => db.volunteerTeam.findMany({ orderBy: { order: "asc" } });

export const isOver = (outreach: { endsAt: Date }, now = new Date()) => outreach.endsAt < now;
