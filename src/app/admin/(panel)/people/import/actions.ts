"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { type ImportSummary, importAnswers, saveSyncSettings } from "@/lib/form-import";
import { readGoogleFormCsv } from "@/lib/google-form-import";

export type ImportState = {
  message?: string;
  done?: { outreach: string } & ImportSummary;
};

const MAX_BYTES = 1024 * 1024;

/**
 * Adds the answers from the Google Form's spreadsheet as blood donor sign-ups
 * for one outreach. People are matched by phone number, so importing the same
 * file twice changes nothing. Nobody is emailed unless the box is ticked.
 */
export async function importGoogleForm(_prev: ImportState, form: FormData): Promise<ImportState> {
  const admin = await requireAdmin("COORDINATOR");

  const outreach = await db.outreach.findUnique({ where: { id: String(form.get("outreachId") ?? "") }, select: { id: true, slug: true, title: true, startsAt: true, venueName: true } });
  if (!outreach) return { message: "Choose the outreach these answers are for." };

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose the spreadsheet file to import." };
  if (file.size > MAX_BYTES) return { message: "That file is larger than 1 MB. Split it and import it in parts." };

  const parsed = readGoogleFormCsv(await file.text());
  if ("error" in parsed) return { message: parsed.error };

  // Unticked, nobody hears anything. Ticked, each person gets the usual confirmation with their number.
  const summary = await importAnswers(parsed.rows, outreach, form.get("notify") === "on");

  await audit(admin.id, "import", "Person", null, `Google Form · ${outreach.title} · ${summary.added} added, ${summary.updated} updated, ${summary.skipped.length} skipped`);
  revalidatePath("/admin/people");
  return { done: { outreach: outreach.title, ...summary } };
}

export type SyncState = { message?: string; saved?: boolean };

/** Chooses the outreach that answers sent from the Google Sheet go to, or turns the automatic import off. */
export async function saveFormSync(_prev: SyncState, form: FormData): Promise<SyncState> {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = String(form.get("outreachId") ?? "");
  const outreach = outreachId ? await db.outreach.findUnique({ where: { id: outreachId }, select: { title: true } }) : null;
  if (outreachId && !outreach) return { message: "Choose an outreach from the list." };
  const notify = Boolean(outreach) && form.get("notify") === "on";

  await saveSyncSettings(outreach ? outreachId : "", notify);
  await audit(admin.id, "settings-updated", "SiteSetting", null, outreach ? `Google Sheet answers go to ${outreach.title}${notify ? ", with emails" : ""}` : "Google Sheet import turned off");
  revalidatePath("/admin/people/import");
  return { saved: true };
}
