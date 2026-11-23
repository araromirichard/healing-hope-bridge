"use server";

import type { GiftCategory } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { GIFT_LABELS } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export async function setGiftReceived(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const id = String(form.get("giftId") ?? "");
  const received = form.get("received") === "1";
  if (!(await db.gift.findUnique({ where: { id } }))) return;
  await db.gift.update({ where: { id }, data: { status: received ? "RECEIVED" : "PLEDGED", receivedAt: received ? new Date() : null } });
  await audit(admin.id, received ? "gift-received" : "gift-unreceived", "Gift", id);
  revalidatePath("/admin/gifts");
}

/** Records a gift that was brought without a pledge. */
export async function addGift(form: FormData) {
  const admin = await requireAdmin("COORDINATOR");
  const category = String(form.get("category") ?? "");
  const outreachId = String(form.get("outreachId") ?? "") || null;
  const back = `/admin/gifts?outreach=${outreachId ?? "all"}`;
  if (!(category in GIFT_LABELS)) redirect(`${back}&error=category`);
  if (outreachId && !(await db.outreach.findUnique({ where: { id: outreachId } }))) redirect("/admin/gifts");

  const description = String(form.get("description") ?? "").trim().slice(0, 500) || null;
  const quantity = String(form.get("quantity") ?? "").trim().slice(0, 120) || null;
  const amountText = String(form.get("amount") ?? "").replace(/[,\s₦]/g, "");
  const amount = amountText ? Number(amountText) : null;
  if (amount !== null && (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000)) redirect(`${back}&error=amount`);
  if (!description && !quantity && amount === null) redirect(`${back}&error=empty`);

  const gift = await db.gift.create({
    data: { category: category as GiftCategory, outreachId, description, quantity, amount: category === "CASH" ? amount : null, status: "RECEIVED", receivedAt: new Date() },
  });
  await audit(admin.id, "gift-added", "Gift", gift.id, GIFT_LABELS[category as GiftCategory]);
  revalidatePath("/admin/gifts");
  redirect(back);
}
