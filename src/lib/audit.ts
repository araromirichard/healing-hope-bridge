import { db } from "./db";

/** Records who did what in the dashboard. Never throws: logging must not break the action. */
export async function audit(adminId: string | null, action: string, entity: string, entityId?: string | null, detail?: string) {
  try {
    await db.auditLog.create({ data: { adminUserId: adminId, action, entity, entityId: entityId ?? null, detail: detail?.slice(0, 500) } });
  } catch (error) {
    console.error("Could not write audit log", error);
  }
}
