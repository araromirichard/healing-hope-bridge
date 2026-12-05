import { DONOR_NUMBER_PATTERN } from "./site";
import { type GetInvolvedInput, fieldErrors, getInvolvedSchema } from "./validation";

/**
 * Reads the spreadsheet (CSV) that Google Forms gives for the blood donation
 * interest form, and turns each answer into a sign-up the site can record.
 * Columns are found by their heading, so their order does not matter.
 */

/** Splits CSV text into rows of cells, honouring quotes, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^﻿/, "");

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const COLUMNS = {
  fullName: "full name",
  phone: "phone number",
  email: "email address",
  age: "age",
  sex: "sex",
  bloodGroup: "blood group",
  genotype: "genotype",
  consent: "consent",
} as const;
type Column = keyof typeof COLUMNS;

const SEX_VALUES: Record<string, string> = { male: "MALE", female: "FEMALE", "prefer not to say": "UNDISCLOSED" };
const unknown = (value: string) => (/^don.?t know$/i.test(value) ? "" : value);

/** `donorNumber` is the registration ID the form already emailed to the person, when the file has it. */
export type ImportRow = { row: number; name: string } & ({ input: GetInvolvedInput; donorNumber?: string } | { reason: string });
export type ParsedImport = { rows: ImportRow[] } | { error: string };

export const MAX_IMPORT_ROWS = 2000;

/**
 * Each answer as a sign-up to give blood, or the reason it cannot be used. Row numbers match the spreadsheet:
 * `firstRow` is the sheet row of the first answer, for a part of the sheet sent under its heading.
 */
export function readGoogleFormCsv(text: string, firstRow = 2): ParsedImport {
  const [header, ...lines] = parseCsv(text);
  if (!header) return { error: "That file is empty." };

  const headings = header.map((h) => h.trim().toLowerCase());
  const at = Object.fromEntries((Object.keys(COLUMNS) as Column[]).map((key) => [key, headings.indexOf(COLUMNS[key])])) as Record<Column, number>;
  const missing = (["fullName", "phone"] as const).filter((key) => at[key] === -1);
  if (missing.length > 0) return { error: `That does not look like the form's responses: there is no "${missing.map((key) => (key === "fullName" ? "Full Name" : "Phone Number")).join('" or "')}" column.` };
  if (lines.length > MAX_IMPORT_ROWS) return { error: `That file has more than ${MAX_IMPORT_ROWS} answers. Split it and import it in parts.` };

  const rows = lines.map((line, index): ImportRow => {
    const get = (key: Column) => (at[key] === -1 ? "" : (line[at[key]] ?? "").trim());
    const row = index + firstRow;
    const name = get("fullName");

    if (at.consent !== -1 && get("consent") === "") return { row, name, reason: "Did not tick the consent box." };

    const parsed = getInvolvedSchema.safeParse({
      fullName: name,
      phone: get("phone"),
      email: get("email"),
      intents: ["blood"],
      bloodGroup: unknown(get("bloodGroup")).toUpperCase().replace(/\s/g, ""),
      firstTimeDonor: "",
      age: get("age"),
      sex: SEX_VALUES[get("sex").toLowerCase()] ?? "",
      genotype: unknown(get("genotype")).toUpperCase(),
      teamId: "",
      isHealthProfessional: false,
      profession: "",
      note: "",
      foodDetails: "",
      clothesDetails: "",
      cashAmount: "",
      consent: true,
      futureContact: false,
    });
    if (!parsed.success) return { row, name, reason: Object.values(fieldErrors(parsed.error)).join(" ") };
    // The ID sits in a column the form's owner added, so look for it by its shape, not its heading.
    const donorNumber = line.map((cell) => cell.trim().toUpperCase()).find((cell) => DONOR_NUMBER_PATTERN.test(cell));
    return { row, name, input: parsed.data, ...(donorNumber ? { donorNumber } : {}) };
  });

  return { rows };
}
