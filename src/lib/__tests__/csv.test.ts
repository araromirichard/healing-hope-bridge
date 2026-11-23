import { describe, expect, it } from "vitest";
import { toCsv } from "../csv";

describe("toCsv", () => {
  it("writes a header and rows with CRLF line endings and a BOM", () => {
    expect(toCsv(["Name", "Count"], [["Ada", 2]])).toBe("﻿Name,Count\r\nAda,2\r\n");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(toCsv(["A"], [['He said "hi", twice']])).toContain('"He said ""hi"", twice"');
    expect(toCsv(["A"], [["line one\nline two"]])).toContain('"line one\nline two"');
  });

  it("neutralises cells a spreadsheet would run as a formula", () => {
    const csv = toCsv(["A"], [["=HYPERLINK(\"http://evil\")"], ["+234"], ["-1"], ["@cmd"]]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+234");
    expect(csv).toContain("'-1");
    expect(csv).toContain("'@cmd");
  });

  it("writes empty cells for null and undefined", () => {
    expect(toCsv(["A", "B", "C"], [[null, undefined, false]])).toContain("\r\n,,false\r\n");
  });
});
