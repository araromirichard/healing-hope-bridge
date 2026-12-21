"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { str } from "@/lib/form";
import { photoPlaces } from "@/lib/site-photos";
import { deleteAsset } from "@/lib/storage";

/** Where a file is used on the site, if anywhere. */
export async function assetUse(asset: { id: string; url: string; showOn?: string[] }) {
  const [photo, flyer] = await Promise.all([
    db.galleryImage.findFirst({ where: { assetId: asset.id }, select: { outreach: { select: { title: true } } } }),
    db.outreach.findFirst({ where: { flyerUrl: asset.url }, select: { title: true } }),
  ]);
  if (photo) return `Photo in ${photo.outreach.title}`;
  if (flyer) return `Flyer for ${flyer.title}`;
  if (asset.showOn?.length) return "Shown on the website";
  return null;
}

/**
 * Chooses where a photo is shown on the public site: the pages ticked, and
 * optionally an outreach's photo gallery. Its caption becomes the alt text.
 */
export async function placePhoto(form: FormData) {
  const admin = await requireAdmin("media");
  const back = (query: string) => redirect(`/admin/media?${query}${str(form, "page") ? `&page=${encodeURIComponent(str(form, "page"))}` : ""}#photo-${str(form, "id")}`);
  const asset = await db.asset.findUnique({ where: { id: str(form, "id") }, include: { image: true } });
  if (!asset || !asset.mimeType.startsWith("image/")) back(`error=${encodeURIComponent("That photo no longer exists.")}`);

  const known = new Set((await photoPlaces()).map(([place]) => place));
  const showOn = form.getAll("showOn").map(String).filter((place) => known.has(place));
  const caption = str(form, "caption", 200) || null;
  const outreachId = str(form, "outreachId") || null;
  if (outreachId && !(await db.outreach.findUnique({ where: { id: outreachId }, select: { id: true } }))) back(`error=${encodeURIComponent("That outreach no longer exists.")}`);

  await db.$transaction(async (tx) => {
    await tx.asset.update({ where: { id: asset!.id }, data: { showOn, caption } });
    const current = asset!.image;
    if (current && current.outreachId !== outreachId) await tx.galleryImage.delete({ where: { id: current.id } });
    if (outreachId && current?.outreachId !== outreachId) {
      const last = await tx.galleryImage.aggregate({ where: { outreachId }, _max: { order: true } });
      await tx.galleryImage.create({ data: { outreachId, url: asset!.url, caption, assetId: asset!.id, order: (last._max.order ?? -1) + 1 } });
    } else if (current && current.outreachId === outreachId && current.caption !== caption) {
      await tx.galleryImage.update({ where: { id: current.id }, data: { caption } });
    }
  });
  await audit(admin.id, "photo-placed", "Asset", asset!.id, `${asset!.name ?? "photo"} · ${showOn.join(", ") || "no pages"}${outreachId ? " · in an outreach gallery" : ""}`);
  for (const path of ["/", "/about", "/what-we-do", "/volunteer", "/get-involved", "/give", "/impact", "/admin/media"]) revalidatePath(path);
  revalidatePath("/outreaches/[slug]", "page");
  back("placed=1");
}

/** Deletes a file from the media library. Files in use on the site are kept. */
export async function removeAsset(form: FormData) {
  const admin = await requireAdmin("media");
  const asset = await db.asset.findUnique({ where: { id: str(form, "id") } });
  if (!asset) redirect("/admin/media");
  const use = await assetUse(asset);
  if (use) redirect(`/admin/media?error=${encodeURIComponent(`That file is in use (${use.toLowerCase()}). Remove it there first.`)}`);

  await deleteAsset(asset.id);
  await audit(admin.id, "file-deleted", "Asset", asset.id, asset.name ?? asset.kind);
  revalidatePath("/admin/media");
  redirect("/admin/media?saved=1");
}
