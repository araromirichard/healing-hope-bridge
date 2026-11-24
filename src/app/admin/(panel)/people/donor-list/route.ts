import { notFound } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { displayPhone } from "@/lib/phone";
import { SEX_LABELS, type Sex } from "@/lib/validation";

/**
 * The list of blood donors for one outreach, for the hospital team carrying
 * out the donation: registration number first, then who the person is and what
 * they told us about themselves. Coordinators and Owners only; every download is logged.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin("COORDINATOR");
  const outreachId = new URL(request.url).searchParams.get("outreach") ?? "";
  const outreach = await db.outreach.findUnique({ where: { id: outreachId }, select: { id: true, slug: true, title: true } });
  if (!outreach) notFound();

  const donors = await db.participation.findMany({
    where: { outreachId: outreach.id, isDonor: true, donorStatus: { not: "NO_SHOW" } },
    include: { person: true },
    orderBy: { donorNumber: "asc" },
  });

  const rows = donors.map(({ donorNumber, firstTimeDonor, person }) => [
    donorNumber,
    person.fullName,
    displayPhone(person.phone),
    person.age,
    person.sex ? SEX_LABELS[person.sex as Sex] : "",
    person.bloodGroup,
    person.genotype,
    firstTimeDonor === null ? "" : firstTimeDonor ? "Yes" : "No",
  ]);
  const csv = toCsv(["Donor registration number", "Name", "Phone", "Age", "Sex", "Blood group (as stated)", "Genotype (as stated)", "First-time donor"], rows);

  await audit(admin.id, "export", "Participation", null, `Donor list for the hospital · ${outreach.title} · ${rows.length} donors`);

  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="hhb-donor-list-${outreach.slug}.csv"`, "Cache-Control": "no-store" },
  });
}
