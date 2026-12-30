import { pickOutreach, volunteerWhere } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireViewer } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

/**
 * CSV of the Volunteers page with the same search and filter: everyone on the
 * team, with their station, and how they took part in the outreach chosen.
 * Every export is logged.
 */
export async function GET(request: Request) {
  const admin = await requireViewer("volunteers");
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { selected } = await pickOutreach(params.outreach);
  const outreach = params.outreach === "all" ? null : selected;
  const healthOnly = params.health === "1";
  const q = (params.q ?? "").trim().slice(0, 100);

  const volunteers = await db.volunteer.findMany({
    where: volunteerWhere({ healthOnly, q }),
    include: { preferredTeam: true, person: { include: { participations: { where: { outreachId: outreach?.id ?? "none" }, include: { assignedTeam: true } } } } },
    orderBy: { person: { fullName: "asc" } },
  });

  const yesNo = (v: boolean) => (v ? "Yes" : "No");
  const rows = volunteers.map((v) => {
    const part = v.person.participations.find((p) => p.isVolunteer);
    return [
      v.person.reference,
      v.person.fullName,
      displayPhone(v.person.phone),
      v.person.email,
      v.preferredTeam?.name ?? "Anywhere",
      ...(outreach ? [yesNo(Boolean(part)), part?.assignedTeam?.name ?? "", part?.checkedInAt ? formatDateTime(part.checkedInAt) : "", part ? yesNo(part.served) : ""] : []),
      yesNo(v.isHealthProfessional),
      v.profession,
      yesNo(v.person.futureContact),
      v.note,
      formatDateTime(v.createdAt),
    ];
  });
  const head = ["Reference", "Name", "Phone", "Email", "Preferred station", ...(outreach ? [`In ${outreach.title}`, "Team on the day", "Checked in", "Served"] : []), "Health professional", "Field", "Future contact", "Note", "Joined"];

  await audit(admin.id, "export", "Volunteer", null, `${rows.length} volunteers · ${outreach?.title ?? "everyone"}${healthOnly ? " · health professionals" : ""}${q ? ` · q=${q}` : ""}`);
  const name = `hhb-volunteers-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(toCsv(head, rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
