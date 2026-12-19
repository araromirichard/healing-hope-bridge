"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { mergePeople } from "@/lib/duplicates";

const back = (params: Record<string, string>) => redirect(`/admin/duplicates?${new URLSearchParams(params)}`);

/** Merges two records into the one the super admin picked to keep. */
export async function mergeDuplicate(form: FormData) {
  const admin = await requireAdmin("owner");
  const a = String(form.get("a") ?? "");
  const b = String(form.get("b") ?? "");
  const keepId = String(form.get("keep") ?? "");
  if (keepId !== a && keepId !== b) back({ error: "Choose which record to keep." });
  const otherId = keepId === a ? b : a;
  const [keep, other] = await Promise.all([db.person.findUnique({ where: { id: keepId } }), db.person.findUnique({ where: { id: otherId } })]);
  if (!keep || !other) back({ error: "One of those records is no longer there. It may have been merged already." });

  const result = await db.$transaction((tx) => mergePeople(tx, keepId, otherId), { timeout: 20_000 });
  // The log keeps references, not personal details.
  await audit(admin.id, "people-merged", "Person", keepId, `${other!.reference} merged into ${keep!.reference}${result.lost.length ? ` · not kept: ${result.lost.join(", ")}` : ""}`);
  revalidatePath("/admin/duplicates");
  revalidatePath("/admin/people");
  const notes = [...result.lost.map((l) => `${l} was not kept`), ...(result.otherEmail ? [`the other email (${result.otherEmail}) was not kept; add it under Correct details if it is the right one`] : [])];
  back({ merged: `Merged into ${keep!.fullName} (${keep!.reference}).${notes.length ? ` Note: ${notes.join("; ")}.` : ""}`, person: keepId });
}

/** Records that two records are different people, so they are not suggested again. */
export async function keepSeparate(form: FormData) {
  const admin = await requireAdmin("owner");
  const [personAId, personBId] = [String(form.get("a") ?? ""), String(form.get("b") ?? "")].sort();
  if (!personAId || !personBId) back({});
  await db.duplicateDecision.upsert({ where: { personAId_personBId: { personAId, personBId } }, update: {}, create: { personAId, personBId, decidedById: admin.id } });
  await audit(admin.id, "people-kept-separate", "Person", personAId, `and ${personBId}`);
  revalidatePath("/admin/duplicates");
  back({ separate: "1" });
}

/** Puts a pair back on the list. */
export async function undoKeepSeparate(form: FormData) {
  const admin = await requireAdmin("owner");
  const id = String(form.get("id") ?? "");
  await db.duplicateDecision.deleteMany({ where: { id } });
  await audit(admin.id, "people-separate-undone", "DuplicateDecision", id);
  revalidatePath("/admin/duplicates");
  back({});
}
