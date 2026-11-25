import QRCode from "qrcode";
import { DONOR_NUMBER_PATTERN } from "@/lib/site";

/**
 * The QR code for a donor registration ID, as a picture the confirmation email
 * can show. It holds the ID and nothing else, so it needs no record lookup and
 * reveals nothing about the person.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ number: string }> }) {
  const number = decodeURIComponent((await params).number).toUpperCase();
  if (!DONOR_NUMBER_PATTERN.test(number)) return new Response("Not found", { status: 404 });

  const png = await QRCode.toBuffer(number, { type: "png", errorCorrectionLevel: "M", margin: 1, width: 360 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" } });
}
