import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { getSyncSettings, importAnswers, saveSyncLast } from "@/lib/form-import";
import { readGoogleFormCsv } from "@/lib/google-form-import";

export const maxDuration = 60;

const MAX_BYTES = 1024 * 1024;
const hash = (value: string) => createHash("sha256").update(value).digest();

/**
 * Receives new answers from the Google Sheet behind the blood donation form.
 * The Apps Script in docs/google-form-sync.gs posts the sheet's heading and its
 * new rows as CSV, with the shared secret and the sheet row the part starts at.
 * Answers are imported exactly as the manual import does, into the outreach
 * chosen on Admin → People → Import answers. Re-sent rows change nothing.
 */
export async function POST(request: Request) {
  const secret = process.env.GOOGLE_FORM_SYNC_SECRET ?? "";
  if (secret.length < 24) return Response.json({ error: "The automatic import is not set up on the site." }, { status: 503 });

  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(hash(given), hash(secret))) return Response.json({ error: "Wrong secret." }, { status: 401 });

  const settings = await getSyncSettings();
  const outreach = settings.outreachId
    ? await db.outreach.findUnique({ where: { id: settings.outreachId }, select: { id: true, slug: true, title: true, startsAt: true, venueName: true } })
    : null;
  // 409 tells the script to keep the rows and try again later, once an outreach is chosen.
  if (!outreach) return Response.json({ error: "No outreach is chosen for the answers. Choose one under Admin → People → Import answers." }, { status: 409 });

  const text = await request.text();
  if (text.length > MAX_BYTES) return Response.json({ error: "Too much at once. Send at most 1 MB." }, { status: 413 });

  const firstRow = Math.max(2, Number.parseInt(request.headers.get("x-first-row") ?? "2", 10) || 2);
  const parsed = readGoogleFormCsv(text, firstRow);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  const summary = await importAnswers(parsed.rows, outreach, settings.notify, { newOnly: true });
  const lastRow = firstRow + parsed.rows.length - 1;
  await saveSyncLast({ at: new Date().toISOString(), outreach: outreach.title, firstRow, lastRow, ...summary });
  await audit(null, "import", "Person", null, `Google Sheet rows ${firstRow}–${lastRow} · ${outreach.title} · ${summary.added} added, ${summary.updated} updated, ${summary.skipped.length} skipped`);
  revalidatePath("/admin/people");
  revalidatePath("/admin/people/import");

  return Response.json({ outreach: outreach.title, added: summary.added, updated: summary.updated, skipped: summary.skipped.length });
}
