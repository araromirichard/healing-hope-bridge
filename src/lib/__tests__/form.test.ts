import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { frenchFields, int, safeUrl, str } from "../form";

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
};

describe("safeUrl", () => {
  it("accepts http(s) links and site paths", () => {
    expect(safeUrl("https://example.org/a")).toBe("https://example.org/a");
    expect(safeUrl("http://example.org")).toBe("http://example.org/");
    expect(safeUrl("/flyer.jpg")).toBe("/flyer.jpg");
  });

  it("rejects scripts, other schemes and protocol-relative links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("//evil.example")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
    expect(safeUrl("")).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});

describe("form readers", () => {
  it("trims and caps text", () => {
    expect(str(form({ name: "  Ada  " }), "name")).toBe("Ada");
    expect(str(form({ name: "abcdef" }), "name", 3)).toBe("abc");
    expect(str(form({}), "missing")).toBe("");
  });

  it("falls back when a number is not a whole number", () => {
    expect(int(form({ n: "12" }), "n")).toBe(12);
    expect(int(form({ n: "1.5" }), "n", 7)).toBe(7);
    expect(int(form({ n: "abc" }), "n", 7)).toBe(7);
  });
});

describe("frenchFields", () => {
  it("collects only the French fields that were filled in", () => {
    const fr = frenchFields(form({ fr_title: "Collecte", fr_tagline: "  ", fr_prepare: "Manger\n\nBoire" }), {
      text: ["title", "tagline"],
      lines: ["prepare"],
    });
    expect(fr).toEqual({ title: "Collecte", prepare: ["Manger", "Boire"] });
  });

  it("returns JSON null when nothing was translated, so English is used", () => {
    expect(frenchFields(form({}), { text: ["title"] })).toBe(Prisma.JsonNull);
  });
});
