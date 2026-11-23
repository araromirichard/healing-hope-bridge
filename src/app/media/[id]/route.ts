import { db } from "@/lib/db";

/**
 * Serves an uploaded gallery photo. Photos of an outreach that is still a
 * draft are not served, so nothing leaks before it is published.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.replace(/\.[a-z]+$/, "");
  if (!/^[a-z0-9]{10,40}$/.test(id)) return new Response("Not found", { status: 404 });

  const file = await db.galleryImageFile.findFirst({
    where: { imageId: id, image: { outreach: { status: { not: "DRAFT" } } } },
    select: { data: true, mimeType: true },
  });
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.data.length),
      // The address never changes for a given photo, so browsers can keep it.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
