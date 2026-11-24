import { randomBytes } from "node:crypto";
import type { Asset, AssetKind } from "@prisma/client";
import { del, put } from "@vercel/blob";
import { db } from "./db";

/**
 * Where uploaded files are kept.
 *
 * - "blob": Vercel Blob, used whenever BLOB_READ_WRITE_TOKEN is set (the live site).
 * - "database": the AssetData table, used in local development and tests so
 *   that neither needs a storage account.
 *
 * Either way every file has an Asset row, and its `url` is what pages link to.
 */
export const storageDriver = (): "blob" | "database" => (process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "database");

export type NewAsset = {
  kind: AssetKind;
  data: Buffer;
  mimeType: string;
  /** File extension without the dot, for the address: "webp", "pdf". */
  extension: string;
  name?: string | null;
  width?: number | null;
  height?: number | null;
  outreachId?: string | null;
};

/** Ids are random and unguessable, since storage addresses are public. */
const newId = () => randomBytes(12).toString("hex");

export async function saveAsset(file: NewAsset): Promise<Asset> {
  const id = newId();
  const common = {
    id,
    kind: file.kind,
    name: file.name?.slice(0, 200) || null,
    mimeType: file.mimeType,
    size: file.data.length,
    width: file.width ?? null,
    height: file.height ?? null,
    outreachId: file.outreachId ?? null,
  };

  if (storageDriver() === "blob") {
    const blob = await put(`${file.kind.toLowerCase()}/${id}.${file.extension}`, file.data, {
      access: "public",
      contentType: file.mimeType,
      addRandomSuffix: false,
      // The address is unique to this file, so it can be cached for good.
      cacheControlMaxAge: 31536000,
    });
    try {
      return await db.asset.create({ data: { ...common, url: blob.url, storageKey: blob.url } });
    } catch (error) {
      await del(blob.url).catch(() => {}); // do not leave a file nobody knows about
      throw error;
    }
  }

  return db.asset.create({
    data: { ...common, url: `/media/${id}.${file.extension}`, data: { create: { data: new Uint8Array(file.data) } } },
  });
}

/** Removes a file and its record. Safe to call for an id that is already gone. */
export async function deleteAsset(id: string): Promise<void> {
  const asset = await db.asset.findUnique({ where: { id } });
  if (!asset) return;
  await db.asset.delete({ where: { id } });
  if (asset.storageKey) {
    // The record is gone either way; a failed delete only leaves an orphaned file.
    await del(asset.storageKey).catch((error) => console.error("Could not delete stored file", asset.storageKey, error));
  }
}

/** Human-readable size: "184 KB", "1.2 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
