import { Prisma } from "@prisma/client";
import { db } from "./db";

/** A send still marked as running after this long is taken to have crashed. */
const STALE_MS = 10 * 60 * 1000;

/**
 * Runs a bulk send only if the same one is not already running, e.g. after a
 * double-click. Returns false, without running it, when it is.
 */
export async function withSendLock(key: string, send: () => Promise<void>): Promise<boolean> {
  await db.sendLock.deleteMany({ where: { key, createdAt: { lt: new Date(Date.now() - STALE_MS) } } });
  try {
    await db.sendLock.create({ data: { key } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
    throw error;
  }
  try {
    await send();
  } finally {
    await db.sendLock.deleteMany({ where: { key } });
  }
  return true;
}
