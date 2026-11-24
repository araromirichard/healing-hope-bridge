import { getAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Serves an uploaded file that is kept in the database (local development and
 * tests; the live site serves files straight from storage). Files belonging to
 * an outreach that is still a draft are only shown to the signed-in team, so
 * nothing leaks before it is published.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.replace(/\.[a-z0-9]+$/, "");
  if (!/^[a-z0-9]{10,40}$/.test(id)) return new Response("Not found", { status: 404 });

  const asset = await db.asset.findUnique({
    where: { id },
    select: { mimeType: true, name: true, data: { select: { data: true } }, outreach: { select: { status: true } } },
  });
  if (!asset?.data) return new Response("Not found", { status: 404 });

  const draft = asset.outreach?.status === "DRAFT";
  if (draft && !(await getAdmin())) return new Response("Not found", { status: 404 });

  const body = new Uint8Array(asset.data.data);
  return new Response(body, {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(body.length),
      // The address never changes for a given file, so browsers can keep it; a draft's is not shared.
      "Cache-Control": draft ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // Documents open in the browser's own viewer and cannot run scripts.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      ...(asset.mimeType === "application/pdf" ? { "Content-Disposition": `inline; filename="${(asset.name ?? "document.pdf").replace(/[^\w.\- ]/g, "_")}"` } : {}),
    },
  });
}
