"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { int, optional, safeUrl, str } from "@/lib/form";
import { deleteAsset } from "@/lib/storage";

function done(outreachId: string, error?: string): never {
  revalidatePath("/", "layout");
  redirect(`/admin/impact?outreach=${outreachId}&${error ? `error=${encodeURIComponent(error)}` : "saved=1"}`);
}

async function outreachOr404(form: FormData) {
  const outreachId = str(form, "outreachId");
  if (!(await db.outreach.findUnique({ where: { id: outreachId } }))) redirect("/admin/impact");
  return outreachId;
}

export async function saveStat(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  const id = str(form, "id");
  const label = str(form, "label", 80);
  const value = Number(str(form, "value", 12).replace(/[,\s]/g, ""));
  if (!label) done(outreachId, "Give the figure a label, for example “Units of blood”.");
  if (!Number.isInteger(value) || value < 0 || value > 100_000_000) done(outreachId, "Enter the figure as a whole number.");

  const data = { label, value, order: int(form, "order") };
  if (id) await db.impactStat.updateMany({ where: { id, outreachId }, data });
  else await db.impactStat.create({ data: { ...data, outreachId } });
  await audit(admin.id, id ? "stat-updated" : "stat-added", "Outreach", outreachId, `${label}: ${value}`);
  done(outreachId);
}

export async function deleteStat(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  await db.impactStat.deleteMany({ where: { id: str(form, "id"), outreachId } });
  await audit(admin.id, "stat-removed", "Outreach", outreachId);
  done(outreachId);
}

/** Starts the figures off from what was recorded at check-in. The team can then correct them. */
export async function fillFromRecords(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  const [donors, firstTime, served, givers] = await Promise.all([
    db.participation.count({ where: { outreachId, isDonor: true, donorStatus: "ATTENDED" } }),
    db.participation.count({ where: { outreachId, isDonor: true, donorStatus: "ATTENDED", firstTimeDonor: true } }),
    db.participation.count({ where: { outreachId, served: true } }),
    db.gift.count({ where: { outreachId, status: "RECEIVED" } }),
  ]);
  const figures: [string, number][] = [
    // Who came to give. The number of units collected comes from the hospital and is typed in.
    ["People who came to give blood", donors],
    ["First-time donors", firstTime],
    ["Volunteers who served", served],
    ["Gifts received", givers],
  ];
  const existing = await db.impactStat.findMany({ where: { outreachId } });
  for (const [order, [label, value]] of figures.entries()) {
    if (value === 0) continue;
    const match = existing.find((s) => s.label === label);
    if (match) await db.impactStat.update({ where: { id: match.id }, data: { value } });
    else await db.impactStat.create({ data: { outreachId, label, value, order } });
  }
  await audit(admin.id, "stats-filled", "Outreach", outreachId);
  done(outreachId);
}

export async function addImage(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  const url = safeUrl(optional(form, "url", 600));
  if (!url) done(outreachId, "Enter a link to the photo, starting with https://");
  const image = await db.galleryImage.create({ data: { outreachId, url: url!, caption: optional(form, "caption", 200), order: int(form, "order") } });
  await audit(admin.id, "photo-added", "Outreach", outreachId, image.id);
  done(outreachId);
}

export async function deleteImage(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  const image = await db.galleryImage.findFirst({ where: { id: str(form, "id"), outreachId } });
  if (image) {
    await db.galleryImage.delete({ where: { id: image.id } });
    // An uploaded photo's file goes with it; a photo added by link has none.
    if (image.assetId) await deleteAsset(image.assetId);
  }
  await audit(admin.id, "photo-removed", "Outreach", outreachId);
  done(outreachId);
}

export async function saveCaption(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = await outreachOr404(form);
  await db.galleryImage.updateMany({ where: { id: str(form, "id"), outreachId }, data: { caption: optional(form, "caption", 200), order: int(form, "order") } });
  await audit(admin.id, "photo-caption", "Outreach", outreachId);
  done(outreachId);
}
