"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { target } from "@/lib/form";
import { DAY_FIGURES } from "./day-figures";

/**
 * Saves the day's hand-counted figures (breast examinations, eye checks…) for
 * one outreach. Only figures that were changed are written; an emptied box
 * removes that figure. They are the outreach's headline figures, so they also
 * show on the Results page and, once the outreach is over, on the site.
 */
export async function saveDayFigures(form: FormData) {
  const admin = await requireAdmin("results");
  const outreachId = String(form.get("outreachId") ?? "");
  const back = (params: Record<string, string>) => redirect(`/admin?${new URLSearchParams({ outreach: outreachId, ...params })}#figures`);
  if (!(await db.outreach.findUnique({ where: { id: outreachId } }))) redirect("/admin");

  const existing = await db.impactStat.findMany({ where: { outreachId } });
  const changes: { label: string; value: number | null }[] = [];
  for (const [i, label] of DAY_FIGURES.entries()) {
    const raw = String(form.get(`figure.${i}`) ?? "").replace(/[,\s]/g, "");
    if (raw === String(form.get(`orig.${i}`) ?? "").replace(/[,\s]/g, "")) continue;
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > 100_000_000)) back({ figuresError: `Enter ${label.toLowerCase()} as a whole number, or leave it empty.` });
    changes.push({ label, value });
  }
  if (changes.length === 0) back({ figuresNote: "Nothing was changed." });

  const nextOrder = Math.max(-1, ...existing.map((s) => s.order)) + 1;
  await db.$transaction(
    changes.map(({ label, value }, i) => {
      const stat = existing.find((s) => s.label.toLowerCase() === label.toLowerCase());
      if (value === null) return db.impactStat.deleteMany({ where: { outreachId, label: stat?.label ?? label } });
      return stat ? db.impactStat.update({ where: { id: stat.id }, data: { value } }) : db.impactStat.create({ data: { outreachId, label, value, order: nextOrder + i } });
    }),
  );
  const summary = changes.map(({ label, value }) => `${label}: ${value ?? "removed"}`).join(" · ");
  await audit(admin.id, "day-figures-saved", "Outreach", outreachId, summary);
  revalidatePath("/admin");
  revalidatePath("/admin/impact");
  back({ figuresSaved: changes.map((c) => c.label).join(", ") });
}

/** Saves what the team hoped for at one outreach. An emptied box removes the target. Dashboard only. */
export async function saveTargets(form: FormData) {
  const admin = await requireAdmin("results");
  const outreachId = String(form.get("outreachId") ?? "");
  if (!(await db.outreach.findUnique({ where: { id: outreachId } }))) redirect("/admin");
  const back = (params: Record<string, string>) => redirect(`/admin?${new URLSearchParams({ outreach: outreachId, ...params })}#key-figures`);

  const data = { targetVisitors: target(form, "targetVisitors"), targetDonors: target(form, "targetDonors") };
  if (data.targetVisitors === undefined || data.targetDonors === undefined) back({ targetsError: "Enter each target as a whole number, or leave it empty." });

  await db.outreach.update({ where: { id: outreachId }, data });
  await audit(admin.id, "targets-saved", "Outreach", outreachId, `Visitors: ${data.targetVisitors ?? "none"} · Donors: ${data.targetDonors ?? "none"}`);
  revalidatePath("/admin");
  back({ targetsSaved: "1" });
}
