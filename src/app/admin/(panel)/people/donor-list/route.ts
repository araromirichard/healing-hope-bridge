import { notFound } from "next/navigation";
import { ATTENDANCE_LABELS, DONATION_LABELS, SCREENING_LABELS } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { formatSheetDate } from "@/lib/google-form-import";
import { displayPhone } from "@/lib/phone";
import { SEX_LABELS, type Sex } from "@/lib/validation";

/** The site's own confirmation email, in the sheet's words. */
const EMAIL_STATUS: Record<string, string> = { sent: "Sent", failed: "Failed", "not-sent": "Not sent" };

/**
 * The list of blood donors for one outreach, for the hospital team carrying
 * out the donation. Its columns are those of the church's Donor Registrations
 * sheet, so the two can be read side by side: who the person is, then how far
 * they got on the day. Coordinators and Owners only; every download is logged.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = new URL(request.url).searchParams.get("outreach") ?? "";
  const outreach = await db.outreach.findUnique({ where: { id: outreachId }, select: { id: true, slug: true, title: true } });
  if (!outreach) notFound();

  const donors = await db.participation.findMany({
    where: { outreachId: outreach.id, isDonor: true },
    include: { person: { include: { messages: { where: { template: "signupConfirmation" }, orderBy: { createdAt: "desc" }, take: 1, select: { status: true } } } } },
    orderBy: { donorNumber: "asc" },
  });

  const rows = donors.map((p) => {
    const { person } = p;
    const emailStatus = p.sheetEmailStatus ?? (!person.email ? "No email" : (EMAIL_STATUS[person.messages[0]?.status ?? ""] ?? "Not sent"));
    return [
      formatSheetDate(p.registeredAt ?? p.createdAt),
      p.donorNumber,
      person.fullName,
      displayPhone(person.phone),
      person.email,
      person.age,
      person.sex ? SEX_LABELS[person.sex as Sex] : "",
      person.bloodGroup,
      person.genotype,
      emailStatus,
      ATTENDANCE_LABELS[p.donorStatus],
      SCREENING_LABELS[p.screeningStatus],
      DONATION_LABELS[p.donationStatus],
      p.packageCollectedAt ? "Collected" : "Not collected",
      p.packageCollectedAt ? formatSheetDate(p.packageCollectedAt) : "",
    ];
  });
  const csv = toCsv(
    ["Registration Date", "Donor ID", "Full Name", "Phone Number", "Email Address", "Age", "Sex", "Blood Group", "Genotype", "Email Status", "Attendance", "Screening Status", "Donation Status", "Package Collection", "Collection Date"],
    rows,
  );

  await audit(admin.id, "export", "Participation", null, `Donor list for the hospital · ${outreach.title} · ${rows.length} donors`);

  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="hhb-donor-list-${outreach.slug}.csv"`, "Cache-Control": "no-store" },
  });
}
