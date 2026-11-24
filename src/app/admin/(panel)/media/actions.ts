"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { str } from "@/lib/form";
import { deleteAsset } from "@/lib/storage";

/** Where a file is used on the site, if anywhere. */
export async function assetUse(asset: { id: string; url: string }) {
  const [photo, flyer] = await Promise.all([
    db.galleryImage.findFirst({ where: { assetId: asset.id }, select: { outreach: { select: { title: true } } } }),
    db.outreach.findFirst({ where: { flyerUrl: asset.url }, select: { title: true } }),
  ]);
  if (photo) return `Photo in ${photo.outreach.title}`;
  if (flyer) return `Flyer for ${flyer.title}`;
  return null;
}

/** Deletes a file from the media library. Files in use on the site are kept. */
export async function removeAsset(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const asset = await db.asset.findUnique({ where: { id: str(form, "id") } });
  if (!asset) redirect("/admin/media");
  const use = await assetUse(asset);
  if (use) redirect(`/admin/media?error=${encodeURIComponent(`That file is in use (${use.toLowerCase()}). Remove it there first.`)}`);

  await deleteAsset(asset.id);
  await audit(admin.id, "file-deleted", "Asset", asset.id, asset.name ?? asset.kind);
  revalidatePath("/admin/media");
  redirect("/admin/media?saved=1");
}
