import { DONATION_LABELS, DONOR_STATUS_LABELS, GIFT_LABELS, SCREENING_LABELS, parsePeopleFilter, peopleWhere, personInclude, pickOutreach } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { requireViewer } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { PATIENT_SERVICE_LABELS, type PatientService, SEX_LABELS, type Sex } from "@/lib/validation";

/** CSV of the People list with the same filters. Coordinators and Owners only; every export is logged. */
export async function GET(request: Request) {
  const admin = await requireViewer("people");
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { selected } = await pickOutreach(params.outreach);
  const outreachId = params.outreach === "all" ? undefined : selected?.id;
  const filter = parsePeopleFilter(params);

  const people = await db.person.findMany({ where: peopleWhere({ ...filter, outreachId }), include: personInclude(outreachId), orderBy: { fullName: "asc" } });

  const yesNo = (value: boolean | null | undefined) => (value === null || value === undefined ? "" : value ? "Yes" : "No");
  const rows = people.map((person) => {
    const part = person.participations[0];
    const donor = person.participations.find((p) => p.isDonor);
    return [
      person.reference,
      person.fullName,
      displayPhone(person.phone),
      person.email,
      person.address,
      person.sex ? SEX_LABELS[person.sex as Sex] : "",
      person.age,
      person.ageRange,
      yesNo(Boolean(donor)),
      donor?.donorNumber,
      person.bloodGroup,
      person.genotype,
      yesNo(donor?.firstTimeDonor),
      donor ? DONOR_STATUS_LABELS[donor.donorStatus] : "",
      donor && donor.donorStatus === "ATTENDED" ? SCREENING_LABELS[donor.screeningStatus] : "",
      donor && donor.donorStatus === "ATTENDED" ? DONATION_LABELS[donor.donationStatus] : "",
      yesNo(person.participations.some((p) => p.isVolunteer) || Boolean(person.volunteer)),
      part?.assignedTeam?.name ?? person.volunteer?.preferredTeam?.name,
      yesNo(person.volunteer?.isHealthProfessional),
      person.volunteer?.profession,
      yesNo(person.participations.some((p) => p.isPatient)),
      [...new Set(person.participations.flatMap((p) => p.patientServices))].map((s) => PATIENT_SERVICE_LABELS[s as PatientService] ?? s).join("; "),
      person.gifts.map((g) => `${GIFT_LABELS[g.category]}${g.description ? `: ${g.description}` : ""}${g.amount ? `: ₦${g.amount}` : ""} (${g.status.toLowerCase()})`).join("; "),
      yesNo(part?.isWalkIn),
      part?.checkedInAt ? formatDateTime(part.checkedInAt) : "",
      yesNo(person.futureContact),
      formatDateTime(person.createdAt),
    ];
  });

  const csv = toCsv(
    ["Reference", "Name", "Phone", "Email", "Address", "Sex", "Age", "Age range", "Blood donor", "Donor number", "Blood group", "Genotype", "First-time donor", "Donor status", "Screening", "Donation", "Volunteer", "Team", "Health professional", "Field", "Patient", "Here for", "Gifts", "Walk-in", "Checked in", "Future contact", "Signed up"],
    rows,
  );

  await audit(admin.id, "export", "Person", null, `${rows.length} rows · ${outreachId ? selected?.title : "everyone"}${filter.q ? ` · q=${filter.q}` : ""}${filter.type ? ` · ${filter.type}` : ""}${filter.status ? ` · ${filter.status}` : ""}${filter.outcome ? ` · ${filter.outcome}` : ""}`);

  const name = `hhb-people-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
