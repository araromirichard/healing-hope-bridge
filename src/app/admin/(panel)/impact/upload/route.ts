import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { MAX_PHOTOS_PER_OUTREACH, MAX_UPLOAD_BYTES, processPhoto, sniffImage } from "@/lib/images";
import { deleteAsset, saveAsset } from "@/lib/storage";
import { readUpload, uploadError as fail } from "@/lib/upload";

/**
 * Receives one photo for an outreach's gallery. Coordinators and Owners only.
 * The dashboard sends photos one at a time so a weak connection only ever
 * loses the photo in flight.
 */
export async function POST(request: Request) {
  const upload = await readUpload(request, "COORDINATOR", "photos");
  if (upload instanceof Response) return upload;
  const { admin, form } = upload;

  const outreachId = String(form.get("outreachId") ?? "");
  const file = form.get("photo");
  const caption = String(form.get("caption") ?? "").trim().slice(0, 200) || null;
  if (!(file instanceof File)) return fail(400, "No photo was sent.");
  if (file.size === 0) return fail(400, "That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) return fail(413, "That photo is too large. The limit is 10 MB.");

  const outreach = await db.outreach.findUnique({ where: { id: outreachId }, select: { id: true, _count: { select: { images: true } } } });
  if (!outreach) return fail(404, "That outreach no longer exists.");
  if (outreach._count.images >= MAX_PHOTOS_PER_OUTREACH) return fail(409, `An outreach can have up to ${MAX_PHOTOS_PER_OUTREACH} photos. Remove some to add more.`);

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(bytes)) return fail(415, "Only JPEG, PNG and WebP photos can be added.");

  let photo: Awaited<ReturnType<typeof processPhoto>>;
  try {
    photo = await processPhoto(bytes);
  } catch {
    return fail(415, "That photo could not be read. It may be damaged; try another copy.");
  }

  const asset = await saveAsset({ kind: "PHOTO", data: photo.data, mimeType: photo.mimeType, extension: "webp", name: file.name, width: photo.width, height: photo.height, outreachId });
  let image;
  try {
    image = await db.galleryImage.create({ data: { outreachId, url: asset.url, caption, order: outreach._count.images, assetId: asset.id } });
  } catch (error) {
    await deleteAsset(asset.id);
    throw error;
  }

  await audit(admin.id, "photo-uploaded", "Outreach", outreachId, `${image.id} · ${Math.round(photo.data.length / 1024)} KB`);
  revalidatePath("/", "layout");
  return Response.json({ id: image.id, url: image.url });
}
