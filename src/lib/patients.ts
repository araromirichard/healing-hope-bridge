import { db } from "./db";
import { uniqueReference } from "./signup";
import { type PatientInput, joinName } from "./validation";

/**
 * Records a patient registered by the team at an outreach and marks them as
 * arrived. One person per phone number, as everywhere else: someone already on
 * record (a donor, a volunteer, last year's patient) keeps their record and
 * reference, with the details just taken replacing the old ones. Coming back
 * for another service at the same outreach adds to what they came for.
 */
export async function recordPatient(input: PatientInput, outreachId: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.person.findUnique({ where: { phone: input.phone } });
    const data = {
      fullName: joinName(input.firstName, input.middleName, input.lastName),
      firstName: input.firstName,
      middleName: input.middleName,
      lastName: input.lastName,
      email: input.email ?? existing?.email ?? null,
      address: input.address ?? existing?.address ?? null,
      sex: input.sex,
      ageRange: input.ageRange,
      consentAt: new Date(),
      futureContact: input.futureContact || existing?.futureContact || false,
    };
    const person = existing
      ? await tx.person.update({ where: { id: existing.id }, data })
      : await tx.person.create({ data: { ...data, phone: input.phone, reference: await uniqueReference(tx) } });

    const current = await tx.participation.findUnique({ where: { personId_outreachId: { personId: person.id, outreachId } } });
    const services = [...new Set([...(current?.patientServices ?? []), ...input.services])];
    if (current) {
      await tx.participation.update({ where: { id: current.id }, data: { isPatient: true, patientServices: services, checkedInAt: current.checkedInAt ?? new Date() } });
    } else {
      await tx.participation.create({ data: { personId: person.id, outreachId, isPatient: true, patientServices: services, isWalkIn: true, checkedInAt: new Date() } });
    }
    return { person, returning: Boolean(existing) };
  });
}
