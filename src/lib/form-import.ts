import { db } from "./db";
import type { Locale } from "./i18n/fill";
import { templates } from "./mail/templates";
import { sendEmail } from "./messaging";
import type { ImportRow } from "./google-form-import";
import { recordSignup } from "./signup";

export type ImportOutreach = { id: string; slug: string; title: string; startsAt: Date; venueName: string };
export type ImportSummary = { added: number; updated: number; skipped: { row: number; name: string; reason: string }[] };

/**
 * Records the Google Form's answers as blood donor sign-ups for one outreach.
 * People are matched by phone number, so the same answers can be sent again
 * without anyone being added twice. Nobody is emailed unless `notify` is set;
 * with `newOnly`, only people not yet signed up for this outreach are, so rows sent again are not re-announced.
 */
export async function importAnswers(rows: ImportRow[], outreach: ImportOutreach, notify: boolean, { newOnly = false } = {}): Promise<ImportSummary> {
  let added = 0;
  let updated = 0;
  const skipped: ImportSummary["skipped"] = [];
  const seen = new Set<string>();

  for (const row of rows) {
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
      let existing = await db.person.findUnique({ where: { phone: row.input.phone }, select: { id: true } });
      if (row.donorNumber) {
        const holder = await db.participation.findUnique({ where: { donorNumber: row.donorNumber }, select: { personId: true } });
        if (holder && holder.personId !== existing?.id) {
          // An ID belongs to one person: refuse the row rather than give it to a second.
          if (existing) {
            skipped.push({ row: row.row, name: row.name, reason: `Registration ID ${row.donorNumber} already belongs to someone else on record.` });
            continue;
          }
          // The person with this ID, under a phone number corrected in the sheet: the ID is what identifies them.
          await db.person.update({ where: { id: holder.personId }, data: { phone: row.input.phone } });
          existing = { id: holder.personId };
        }
      }
      const current = existing ? await db.participation.findUnique({ where: { personId_outreachId: { personId: existing.id, outreachId: outreach.id } }, select: { donorNumber: true } }) : null;
      // The website's own ID, about to be replaced by the one the sheet gave.
      const replaced = row.donorNumber && current?.donorNumber && current.donorNumber !== row.donorNumber ? current.donorNumber : null;

      await recordSignup(row.input, outreach, {
        silent: !notify || (newOnly && Boolean(current)),
        teamAlert: false,
        donorNumber: row.donorNumber,
        registeredAt: row.registeredAt,
        sheetEmailStatus: row.emailStatus,
      });
      if (replaced && row.donorNumber) await tellOfNewId(existing!.id, replaced, row.donorNumber);
      if (existing) updated++;
      else added++;
    } catch (error) {
      console.error("Import row failed", row.row, error);
      skipped.push({ row: row.row, name: row.name, reason: "Could not be saved. Try this row again." });
    }
  }
  return { added, updated, skipped };
}

/**
 * Someone who signed up on the website and on the Google Form was emailed two IDs.
 * The form's is kept, so if the website's had been sent to them, they are told which to use.
 */
async function tellOfNewId(personId: string, previous: string, donorNumber: string) {
  const person = await db.person.findUnique({ where: { id: personId }, select: { fullName: true, email: true, locale: true } });
  if (!person?.email) return;
  const told = await db.messageLog.findFirst({ where: { personId, template: "signupConfirmation", body: { contains: previous } }, select: { id: true } });
  if (!told) return;
  const locale: Locale = person.locale === "fr" ? "fr" : "en";
  await sendEmail({ to: person.email, template: "donorIdChanged", content: templates.donorIdChanged({ fullName: person.fullName, donorNumber, previous }, locale), personId });
}

/** Where the automatic import from the Google Sheet puts answers, and how the last delivery went. Kept in SiteSetting. */
const SYNC_KEYS = { outreachId: "formSyncOutreachId", notify: "formSyncNotify", last: "formSyncLast" } as const;

export type SyncLast = { at: string; outreach: string; firstRow: number; lastRow: number } & ImportSummary;
export type SyncSettings = { outreachId: string; notify: boolean; last: SyncLast | null };

export async function getSyncSettings(): Promise<SyncSettings> {
  const rows = await db.siteSetting.findMany({ where: { key: { in: Object.values(SYNC_KEYS) } } });
  const value = (key: string) => rows.find((r) => r.key === key)?.value ?? "";
  let last: SyncLast | null = null;
  try {
    last = value(SYNC_KEYS.last) ? (JSON.parse(value(SYNC_KEYS.last)) as SyncLast) : null;
  } catch {
    last = null;
  }
  return { outreachId: value(SYNC_KEYS.outreachId), notify: value(SYNC_KEYS.notify) === "1", last };
}

const put = (key: string, value: string) => db.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });

export async function saveSyncSettings(outreachId: string, notify: boolean) {
  await put(SYNC_KEYS.outreachId, outreachId);
  await put(SYNC_KEYS.notify, notify ? "1" : "");
}

/**
 * Records a delivery. Each delivery carries only new rows, so skipped rows from earlier deliveries are
 * kept (unless this one re-sent them) for the team to fix in the sheet; at most the latest 50.
 */
export async function saveSyncLast(last: SyncLast) {
  const previous = (await getSyncSettings()).last?.skipped ?? [];
  const earlier = previous.filter((s) => s.row < last.firstRow || s.row > last.lastRow);
  const skipped = [...earlier, ...last.skipped].sort((a, b) => a.row - b.row).slice(-50);
  await put(SYNC_KEYS.last, JSON.stringify({ ...last, skipped }));
}
