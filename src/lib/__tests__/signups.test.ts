import { describe, expect, it } from "vitest";
import { signUpsByDay } from "../admin";

describe("sign-ups by day", () => {
  const now = new Date("2026-12-19T08:00:00Z"); // 9:00 am in Lagos

  it("covers the last 14 days in Lagos time, oldest first, with empty days at 0", () => {
    const days = signUpsByDay([], now);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual(["2026-12-06", 0]);
    expect(days[13]).toEqual(["2026-12-19", 0]);
  });

  it("counts each sign-up on its Lagos day and leaves out older ones", () => {
    const days = new Map(
      signUpsByDay(
        [
          new Date("2026-12-18T23:30:00Z"), // 12:30 am on the 19th in Lagos
          new Date("2026-12-19T07:00:00Z"),
          new Date("2026-12-10T12:00:00Z"),
          new Date("2026-11-08T12:00:00Z"), // too old
        ],
        now,
      ),
    );
    expect(days.get("2026-12-19")).toBe(2);
    expect(days.get("2026-12-10")).toBe(1);
    expect([...days.values()].reduce((a, b) => a + b, 0)).toBe(3);
  });
});
