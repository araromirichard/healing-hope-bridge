"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readGoogleFormCsv } from "@/lib/google-form-import";
import { recordSignup } from "@/lib/signup";

export type ImportState = {
  message?: string;
  done?: { outreach: string; added: number; updated: number; skipped: { row: number; name: string; reason: string }[] };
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
  const notify = form.get("notify") === "on";
  let added = 0;
  let updated = 0;
  const skipped: NonNullable<ImportState["done"]>["skipped"] = [];
  const seen = new Set<string>();

  for (const row of parsed.rows) {
    if ("reason" in row) {
      skipped.push(row);
      continue;
    }
    if (seen.has(row.input.phone)) {
      skipped.push({ row: row.row, name: row.name, reason: "Same phone number as an earlier row in this file." });
      continue;
    }
    seen.add(row.input.phone);
    try {
      const existing = await db.person.findUnique({ where: { phone: row.input.phone }, select: { id: true } });
      const existed = Boolean(existing);
      if (row.donorNumber) {
        // An ID belongs to one person: refuse the row rather than give it to a second.
        const holder = await db.participation.findUnique({ where: { donorNumber: row.donorNumber }, select: { personId: true } });
        if (holder && holder.personId !== existing?.id) {
          skipped.push({ row: row.row, name: row.name, reason: `Registration ID ${row.donorNumber} already belongs to someone else on record.` });
          continue;
        }
      }
      await recordSignup(row.input, outreach, { silent: !notify, teamAlert: false, donorNumber: row.donorNumber });
      if (existed) updated++;
      else added++;
    } catch (error) {
      console.error("Import row failed", row.row, error);
      skipped.push({ row: row.row, name: row.name, reason: "Could not be saved. Try this row again." });
    }
  }

  await audit(admin.id, "import", "Person", null, `Google Form · ${outreach.title} · ${added} added, ${updated} updated, ${skipped.length} skipped`);
  revalidatePath("/admin/people");
  return { done: { outreach: outreach.title, added, updated, skipped } };
}
