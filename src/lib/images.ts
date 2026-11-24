import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
// Documents are stored as they are, so they must fit in one request to the host.
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTOS_PER_OUTREACH = 80;
const MAX_SIDE = 1600;

export type ImageKind = "jpeg" | "png" | "webp";

/**
 * Identifies an image by its first bytes. The file name and the type the
 * browser reports are never trusted: both can be set to anything.
 */
export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (starts(0xff, 0xd8, 0xff)) return "jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  // RIFF....WEBP
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "webp";
  return null;
}

/**
 * Prepares an uploaded photo for the site: turned the right way up, scaled to
 * at most 1600px, and re-encoded as WebP. Re-encoding also drops everything
 * the camera attached to the file, including where it was taken.
 */
export async function processPhoto(input: Buffer) {
  const { data, info } = await sharp(input, { failOn: "error", limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, mimeType: "image/webp" };
}

/** True when the file really is a PDF, going by its first bytes. */
export const isPdf = (bytes: Uint8Array) => bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d; // %PDF-
