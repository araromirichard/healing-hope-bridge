import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { MAX_DOCUMENT_BYTES, MAX_UPLOAD_BYTES, isPdf, processPhoto, sniffImage } from "@/lib/images";
import { saveAsset } from "@/lib/storage";
import { readUpload, uploadError as fail } from "@/lib/upload";

/**
 * Receives a flyer for an outreach, or a general file for the media library.
 * Images are resized and re-encoded like gallery photos; PDFs are kept as they
 * are. Coordinators and Owners only.
 */
export async function POST(request: Request) {
  const upload = await readUpload(request, "COORDINATOR", "files");
  if (upload instanceof Response) return upload;
  const { admin, form } = upload;

  const kind = form.get("kind") === "FLYER" ? "FLYER" : "FILE";
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "No file was sent.");
  if (file.size === 0) return fail(400, "That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) return fail(413, "That file is too large. The limit is 10 MB.");

  // A flyer may be uploaded while its outreach is still being created, so the link is optional.
  const requested = String(form.get("outreachId") ?? "");
  const outreachId = requested && (await db.outreach.findUnique({ where: { id: requested }, select: { id: true } })) ? requested : null;

  const bytes = Buffer.from(await file.arrayBuffer());
  let asset;
  if (sniffImage(bytes)) {
    let image: Awaited<ReturnType<typeof processPhoto>>;
    try {
      image = await processPhoto(bytes);
    } catch {
      return fail(415, "That image could not be read. It may be damaged; try another copy.");
    }
    asset = await saveAsset({ kind, data: image.data, mimeType: image.mimeType, extension: "webp", name: file.name, width: image.width, height: image.height, outreachId });
  } else if (kind === "FILE" && isPdf(bytes)) {
    if (bytes.length > MAX_DOCUMENT_BYTES) return fail(413, "That PDF is too large. The limit for documents is 4 MB.");
    asset = await saveAsset({ kind, data: bytes, mimeType: "application/pdf", extension: "pdf", name: file.name, outreachId });
  } else {
    return fail(415, kind === "FLYER" ? "A flyer must be a JPEG, PNG or WebP image." : "Only JPEG, PNG and WebP images and PDF documents can be added.");
  }

  await audit(admin.id, kind === "FLYER" ? "flyer-uploaded" : "file-uploaded", "Asset", asset.id, `${asset.name ?? ""} · ${Math.round(asset.size / 1024)} KB`);
  revalidatePath("/admin/media");
  return Response.json({ id: asset.id, url: asset.url });
}
