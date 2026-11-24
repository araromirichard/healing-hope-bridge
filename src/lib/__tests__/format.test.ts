import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatTime, shortArea } from "../format";

// 08:00 in Lagos (UTC+1), whatever the machine's own time zone.
const drive = new Date("2026-12-19T07:00:00Z");

describe("dates and times", () => {
  it("shows dates in Lagos time, in each language", () => {
    // The comma after the weekday varies between ICU versions.
    expect(formatDate(drive)).toMatch(/^Saturday,? 19 December 2026$/);
    expect(formatDate(drive, "fr")).toBe("samedi 19 décembre 2026");
  });

  it("uses a 12-hour clock in English and 24-hour in French", () => {
    expect(formatTime(drive)).toBe("8:00 am");
    expect(formatTime(drive, "fr")).toBe("08:00");
  });

  it("does not move a late-evening time onto the next day", () => {
    expect(formatDateTime(new Date("2026-12-19T22:30:00Z"))).toBe("19 Dec 2026, 11:30 pm");
  });
});

describe("shortArea", () => {
  it("keeps the last two parts of an address", () => {
    expect(shortArea("Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos")).toBe("Sangotedo, Lagos");
  });

  it("copes with stray commas and a single part", () => {
    expect(shortArea("Lagos, ")).toBe("Lagos");
  });
});
