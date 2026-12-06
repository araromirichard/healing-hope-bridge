import { describe, expect, it } from "vitest";
import { formatSheetDate, parseCsv, readGoogleFormCsv, readSheetDate } from "../google-form-import";

const HEADER = "Timestamp,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Consent";
const CONSENT = "I consent to the use of my information for this blood donation drive.";

describe("parseCsv", () => {
  it("reads quoted cells with commas, quotes and line breaks in them", () => {
    expect(parseCsv('a,"b, c","say ""hi""","two\nlines"\r\n1,2,3,4\r\n')).toEqual([
      ["a", "b, c", 'say "hi"', "two\nlines"],
      ["1", "2", "3", "4"],
    ]);
  });

  it("ignores the byte-order mark and blank lines", () => {
    expect(parseCsv("﻿a,b\n\n,\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("readGoogleFormCsv", () => {
  const read = (...lines: string[]) => {
    const result = readGoogleFormCsv([HEADER, ...lines].join("\r\n"));
    if ("error" in result) throw new Error(result.error);
    return result.rows;
  };

  it("turns an answer into a blood donor sign-up", () => {
    const [row] = read(`11/20/2026 10:00:00,Ada Obi,0803 123 4567,ADA@Example.com,41,Female,o+,as,${CONSENT}`);
    expect(row).toMatchObject({ row: 2, name: "Ada Obi" });
    expect("input" in row && row.input).toMatchObject({ fullName: "Ada Obi", phone: "+2348031234567", email: "ada@example.com", age: 41, sex: "FEMALE", bloodGroup: "O+", genotype: "AS", intents: ["blood"], consent: true });
  });

  it("keeps the registration ID the form already gave someone, whatever its column is called", () => {
    const result = readGoogleFormCsv([`${HEADER},Donor ID`, `11/20/2026 10:00:00,Ada Obi,0803 123 4567,ada@example.com,41,Female,O+,AS,${CONSENT},cgmi-bd-2026-0027`, `11/20/2026 10:05:00,Bola Ade,0803 123 4568,,,Male,,,${CONSENT},`].join("\r\n"));
    if ("error" in result) throw new Error(result.error);
    expect(result.rows[0]).toMatchObject({ donorNumber: "CGMI-BD-2026-0027" });
    expect(result.rows[1]).not.toHaveProperty("donorNumber");
  });

  it("treats \"Don't know\" and blanks as not known", () => {
    const [row] = read(`x,Ada Obi,08031234567,,,Prefer not to say,Don't know,Don’t know,${CONSENT}`);
    expect("input" in row && row.input).toMatchObject({ email: null, age: null, sex: "UNDISCLOSED", bloodGroup: null, genotype: null });
  });

  it("gives the reason a row cannot be used, with its spreadsheet row number", () => {
    const rows = read(`x,Ada Obi,08031234567,,,Male,,,${CONSENT}`, `x,Bad Phone,12345,,,Male,,,${CONSENT}`, "x,No Consent,08031234568,,,Male,,,");
    expect(rows[1]).toMatchObject({ row: 3, name: "Bad Phone" });
    expect("reason" in rows[1] && rows[1].reason).toContain("valid Nigerian phone number");
    expect(rows[2]).toMatchObject({ row: 4, reason: "Did not tick the consent box." });
  });

  it("numbers rows from the sheet row a part of the sheet starts at", () => {
    const result = readGoogleFormCsv([HEADER, `x,Ada Obi,08031234567,,,Male,,,${CONSENT}`, `x,Bad Phone,12345,,,Male,,,${CONSENT}`].join("\r\n"), 40);
    expect("rows" in result && result.rows.map((r) => r.row)).toEqual([40, 41]);
  });

  it("finds columns by heading, whatever their order", () => {
    const result = readGoogleFormCsv(`Phone Number,Consent,Full Name\r\n08031234567,${CONSENT},Ada Obi`);
    expect("rows" in result && "input" in result.rows[0] && result.rows[0].input.fullName).toBe("Ada Obi");
  });

  it("refuses a file that is not the form's answers", () => {
    expect(readGoogleFormCsv("")).toEqual({ error: "That file is empty." });
    expect(readGoogleFormCsv("Item,Quantity\r\nRice,4")).toMatchObject({ error: expect.stringContaining("Full Name") });
  });
});

describe("the Donor Registrations tab", () => {
  const HEAD = "Registration Date,Donor ID,Full Name,Phone Number,Email Address,Age,Sex,Blood Group,Genotype,Email Status,Attendance,Screening Status,Donation Status,Package Collection,Collection Date";

  it("keeps the ID, registration date and email status, without a consent column", () => {
    const result = readGoogleFormCsv(`${HEAD}\r\n11/1/2026 14:43:04,CGMI-BD-2026-0001,Ada Obi,8060656220,ada@example.com,38,Male,O+,AA,Sent,Not arrived,Not screened,Not started,Not collected,`);
    if ("error" in result) throw new Error(result.error);
    expect(result.rows[0]).toMatchObject({ donorNumber: "CGMI-BD-2026-0001", emailStatus: "Sent", registeredAt: new Date("2026-11-01T13:43:04Z") });
    expect("input" in result.rows[0] && result.rows[0].input.phone).toBe("+2348060656220");
  });
});

describe("sheet dates", () => {
  it("reads month-first dates as Lagos time, and writes them back the same way", () => {
    expect(readSheetDate("11/1/2026 14:43:04")).toEqual(new Date("2026-11-01T13:43:04Z"));
    expect(readSheetDate("12/19/2026")).toEqual(new Date("2026-12-18T23:00:00Z"));
    expect(formatSheetDate(new Date("2026-11-01T13:43:04Z"))).toBe("11/1/2026 14:43:04");
  });

  it("ignores what is not a date", () => {
    expect(readSheetDate("")).toBeUndefined();
    expect(readSheetDate("2/30/2026")).toBeUndefined();
    expect(readSheetDate("13/1/2026")).toBeUndefined();
    expect(readSheetDate("Sent")).toBeUndefined();
  });
});
