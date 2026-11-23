import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { getAdmin, hasRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_PHOTOS_PER_OUTREACH, MAX_UPLOAD_BYTES, processPhoto, sniffImage } from "@/lib/images";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Receives one photo for an outreach's gallery. Coordinators and Owners only.
 * The dashboard sends photos one at a time so a weak connection only ever
 * loses the photo in flight.
 */
export async function POST(request: Request) {
  const admin = await getAdmin();
  if (!admin) return fail(401, "Please sign in again.");
  if (!hasRole(admin, "COORDINATOR")) return fail(403, "Your login cannot add photos.");

  // Uploads must come from the dashboard itself, not from another site.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail(403, "Uploads must come from the dashboard.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "The upload did not arrive whole. Please try again.");
  }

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

  const image = await db.$transaction(async (tx) => {
    const created = await tx.galleryImage.create({ data: { outreachId, url: "", caption, order: outreach._count.images } });
    await tx.galleryImageFile.create({ data: { imageId: created.id, data: photo.data, mimeType: photo.mimeType, width: photo.width, height: photo.height } });
    // The public address of the photo, served by /media/[id].
    return tx.galleryImage.update({ where: { id: created.id }, data: { url: `/media/${created.id}.webp` } });
  });

  await audit(admin.id, "photo-uploaded", "Outreach", outreachId, `${image.id} · ${Math.round(photo.data.length / 1024)} KB`);
  revalidatePath("/", "layout");
  return Response.json({ id: image.id, url: image.url });
}
