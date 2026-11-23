import { describe, expect, it } from "vitest";
import { safeUrl } from "../form";
import { formatTitled, parseLines, parseTitled, slugify } from "../lines";

describe("parseLines", () => {
  it("keeps one item per non-empty line, trimmed", () => {
    expect(parseLines("  Eat well \n\n Drink water\r\n")).toEqual(["Eat well", "Drink water"]);
  });

  it("caps the number of lines", () => {
    expect(parseLines("a\nb\nc", 2)).toEqual(["a", "b"]);
  });
});

describe("parseTitled", () => {
  it("splits each line on the first bar", () => {
    expect(parseTitled("Does it hurt? | A brief pinch | that is all\nNo bar here")).toEqual([
      { title: "Does it hurt?", text: "A brief pinch | that is all" },
      { title: "No bar here", text: "" },
    ]);
  });

  it("drops lines without a title, and round-trips with formatTitled", () => {
    expect(parseTitled(" | orphan text")).toEqual([]);
    const items = [{ title: "Arrive", text: "Come from 8am." }];
    expect(parseTitled(formatTitled(items))).toEqual(items);
  });
});

describe("slugify", () => {
  it("makes a web address from a title", () => {
    expect(slugify("Blood Donation Drive: December 2026!")).toBe("blood-donation-drive-december-2026");
    expect(slugify("  Café & Care  ")).toBe("cafe-care");
    expect(slugify("!!!")).toBe("");
  });
});

describe("safeUrl", () => {
  it("accepts http(s) links and site-relative paths", () => {
    expect(safeUrl("https://example.com/photo.jpg")).toBe("https://example.com/photo.jpg");
    expect(safeUrl("/flyer.jpg")).toBe("/flyer.jpg");
  });

  it("rejects scripts, data links and protocol-relative links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,<script>")).toBeNull();
    expect(safeUrl("//evil.example/x.png")).toBeNull();
    expect(safeUrl("not a link")).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});
