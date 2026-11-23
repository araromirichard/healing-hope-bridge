import { getOutreachBySlug } from "@/lib/outreach";
import { SITE_URL } from "@/lib/site";

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// RFC 5545 text escaping.
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** "Add to calendar": an .ics file for one outreach. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const outreach = await getOutreachBySlug((await params).slug);
  if (!outreach) return new Response("Not found", { status: 404 });

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Healing & Hope Bridge//Outreach//EN",
    "BEGIN:VEVENT",
    `UID:${outreach.id}@healing-hope-bridge`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(outreach.startsAt)}`,
    `DTEND:${icsDate(outreach.endsAt)}`,
    `SUMMARY:${esc(`${outreach.title} | Healing & Hope Bridge`)}`,
    `LOCATION:${esc(`${outreach.venueName}, ${outreach.address}`)}`,
    `DESCRIPTION:${esc(outreach.description)}`,
    `URL:${SITE_URL}/outreaches/${outreach.slug}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${outreach.slug}.ics"`,
    },
  });
}
