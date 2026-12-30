"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalisePhone } from "@/lib/phone";
import { AGE_RANGES, OLD_AGE_RANGES, BLOOD_GROUPS, GENOTYPES, SEXES, joinName } from "@/lib/validation";

/** Fields the super admin can correct, as the form names them. */
const PERSON_FIELDS = ["fullName", "firstName", "middleName", "lastName", "email", "phone", "address", "sex", "age", "ageRange", "bloodGroup", "genotype", "futureContact"] as const;
const VOLUNTEER_FIELDS = ["preferredTeamId", "isHealthProfessional", "profession"] as const;
type Field = (typeof PERSON_FIELDS)[number] | (typeof VOLUNTEER_FIELDS)[number];

const LABELS: Record<Field, string> = {
  fullName: "name",
  firstName: "first name",
  middleName: "middle name",
  lastName: "last name",
  email: "email",
  phone: "phone",
  address: "address",
  sex: "sex",
  age: "age",
  ageRange: "age range",
  bloodGroup: "blood group",
  genotype: "genotype",
  futureContact: "future contact",
  preferredTeamId: "station",
  isHealthProfessional: "health professional",
  profession: "field",
};

const read = (form: FormData, name: string) => {
  const value = form.get(name);
  // Checkboxes send nothing when unticked; the form marks them with a hidden "0".
  return typeof value === "string" ? value.trim() : "";
};
const oneOf = (list: readonly string[], value: string) => value === "" || list.includes(value);

/**
 * Corrects a donor's or volunteer's details. A partial update: each field is
 * sent with the value it had when the form was opened (orig.<name>), and only
 * fields the super admin actually changed are written. Anything else, including
 * a change someone else made meanwhile, is left alone.
 */
export async function updatePerson(form: FormData) {
  const admin = await requireAdmin("owner");
  const id = read(form, "id");
  const back = (params: Record<string, string>) => redirect(`/admin/people/${id}?${new URLSearchParams(params)}#edit`);
  const person = await db.person.findUnique({ where: { id }, include: { volunteer: true } });
  if (!person) redirect("/admin/people");

  const changed = (name: Field) => form.has(name) && read(form, name) !== read(form, `orig.${name}`);
  const fields = [...PERSON_FIELDS, ...VOLUNTEER_FIELDS].filter(changed);
  if (fields.length === 0) back({ note: "Nothing was changed." });

  const data: Prisma.PersonUpdateInput = {};
  const volunteer: Prisma.VolunteerUncheckedUpdateInput = {};
  const errors: string[] = [];
  const value = (name: Field) => read(form, name);

  for (const name of fields) {
    const v = value(name);
    switch (name) {
      case "fullName":
        if (v.length < 2 || v.length > 120) errors.push("Enter their name.");
        else data.fullName = v.replace(/\s+/g, " ");
        break;
      case "firstName":
      case "lastName":
        if (!v) errors.push(`Enter their ${LABELS[name]}.`);
        else data[name] = v.slice(0, 60);
        break;
      case "middleName":
      case "address":
        data[name] = v ? v.slice(0, name === "address" ? 300 : 60) : null;
        break;
      case "email":
        if (v && !z.email().safeParse(v.toLowerCase()).success) errors.push("Enter a valid email address, or leave it empty.");
        else data.email = v ? v.toLowerCase() : null;
        break;
      case "phone": {
        if (!v) {
          data.phone = null;
          break;
        }
        const phone = normalisePhone(v);
        if (!phone) errors.push("Enter a valid Nigerian phone number, for example 0803 123 4567.");
        else data.phone = phone;
        break;
      }
      case "age": {
        const age = Number(v);
        if (v && (!Number.isInteger(age) || age < 1 || age > 120)) errors.push("Enter their age in years, or leave it empty.");
        else data.age = v ? age : null;
        break;
      }
      case "sex":
        if (!oneOf(SEXES, v)) errors.push("Choose sex from the list.");
        else data.sex = v || null;
        break;
      case "ageRange":
        if (!oneOf([...AGE_RANGES, ...OLD_AGE_RANGES], v)) errors.push("Choose an age range from the list.");
        else data.ageRange = v || null;
        break;
      case "bloodGroup":
        if (!oneOf(BLOOD_GROUPS, v)) errors.push("Choose a blood group from the list.");
        else data.bloodGroup = v || null;
        break;
      case "genotype":
        if (!oneOf(GENOTYPES, v)) errors.push("Choose a genotype from the list.");
        else data.genotype = v || null;
        break;
      case "futureContact":
        data.futureContact = v === "1";
        break;
      case "preferredTeamId":
        if (v && !(await db.volunteerTeam.findUnique({ where: { id: v } }))) errors.push("Choose a station from the list.");
        else volunteer.preferredTeamId = v || null;
        break;
      case "isHealthProfessional":
        volunteer.isHealthProfessional = v === "1";
        break;
      case "profession":
        volunteer.profession = v ? v.slice(0, 80) : null;
        break;
    }
  }
  if (errors.length) back({ error: errors.join(" ") });

  // Where the name is kept in parts, the full name follows them.
  if (person!.firstName && person!.lastName && (data.firstName !== undefined || data.middleName !== undefined || data.lastName !== undefined)) {
    const first = (data.firstName as string | undefined) ?? person!.firstName;
    const middle = data.middleName !== undefined ? (data.middleName as string | null) : person!.middleName;
    const last = (data.lastName as string | undefined) ?? person!.lastName;
    data.fullName = joinName(first, middle, last);
  }

  try {
    await db.$transaction(async (tx) => {
      if (Object.keys(data).length) await tx.person.update({ where: { id }, data });
      if (Object.keys(volunteer).length && person!.volunteer) await tx.volunteer.update({ where: { personId: id }, data: volunteer });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") back({ error: "Someone else on record already has that phone number." });
    throw error;
  }

  const what = fields.map((f) => LABELS[f]);
  // The log says what was corrected, not the old or new details.
  await audit(admin.id, "person-updated", "Person", id, `Changed ${what.join(", ")}`);
  revalidatePath(`/admin/people/${id}`);
  revalidatePath("/admin/people");
  back({ saved: `Saved: ${what.join(", ")}.` });
}
