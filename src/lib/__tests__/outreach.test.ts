import { describe, expect, it } from "vitest";
import { localise, titledList } from "../outreach";

describe("titledList", () => {
  it("keeps well-formed items and drops anything else", () => {
    expect(titledList([{ title: "A", text: "a" }, { title: 1, text: "b" }, "x", null, [1]])).toEqual([{ title: "A", text: "a" }]);
  });

  it("returns an empty list for non-arrays", () => {
    expect(titledList(null)).toEqual([]);
    expect(titledList({ title: "A", text: "a" })).toEqual([]);
  });
});

describe("localise", () => {
  const record = { title: "Blood drive", tagline: "Give", fr: { title: "Collecte", tagline: "" } };

  it("swaps in French field by field, keeping English where French is empty", () => {
    expect(localise(record, "fr", ["title", "tagline"])).toMatchObject({ title: "Collecte", tagline: "Give" });
  });

  it("leaves English alone", () => {
    expect(localise(record, "en", ["title"])).toBe(record);
  });

  it("ignores fields that are not translatable", () => {
    expect(localise({ title: "A", secret: "s", fr: { secret: "x" } }, "fr", ["title"]).secret).toBe("s");
  });

  it("copes with no French at all", () => {
    const plain = { title: "A", fr: null };
    expect(localise(plain, "fr", ["title"])).toBe(plain);
  });
});
