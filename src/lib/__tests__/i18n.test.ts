import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fill, isLocale } from "../i18n/fill";
import { fr, frErrors } from "../i18n/fr";
import { TRANSLATABLE, localise } from "../outreach";

/** Every {placeholder} used in a message, at any depth. */
function placeholders(value: unknown, path = ""): Record<string, string[]> {
  if (typeof value === "string") return { [path]: [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort() };
  if (value && typeof value === "object") return Object.assign({}, ...Object.entries(value).map(([k, v]) => placeholders(v, `${path}.${k}`)));
  return {};
}

describe("messages", () => {
  it("French uses exactly the same placeholders as English, message by message", () => {
    expect(placeholders(fr)).toEqual(placeholders(en));
  });

  it("no French message is left empty where English has text", () => {
    const flat = (value: unknown, path = ""): [string, string][] =>
      typeof value === "string" ? [[path, value]] : value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => flat(v, `${path}.${k}`)) : [];
    const english = new Map(flat(en));
    for (const [path, text] of flat(fr)) if (english.get(path)) expect(text, path).not.toBe("");
  });

  it("the give options keep their intent keys in both languages", () => {
    expect(fr.give.options.map((o) => o.intent)).toEqual(en.give.options.map((o) => o.intent));
  });
});

describe("fill", () => {
  it("fills placeholders and leaves unknown ones alone", () => {
    expect(fill("Thank you, {name}.", { name: "Ada" })).toBe("Thank you, Ada.");
    expect(fill("Across {count} outreaches.", { count: 3 })).toBe("Across 3 outreaches.");
    expect(fill("{a} and {b}", { a: "x" })).toBe("x and {b}");
  });
});

describe("isLocale", () => {
  it("accepts only the two site languages", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale("../fr")).toBe(false);
  });
});

describe("localise", () => {
  const team = { id: "t1", name: "Welfare", description: "Sort and share out food items and clothes.", fr: { name: "Aide sociale", description: "", id: "hacked" } };

  it("returns the record untouched in English", () => {
    expect(localise(team, "en", TRANSLATABLE.team)).toBe(team);
  });

  it("swaps in French field by field, falling back to English where French is empty", () => {
    const result = localise(team, "fr", TRANSLATABLE.team);
    expect(result.name).toBe("Aide sociale");
    expect(result.description).toBe("Sort and share out food items and clothes.");
  });

  it("only ever replaces the fields that are meant to be translated", () => {
    expect(localise(team, "fr", TRANSLATABLE.team).id).toBe("t1");
  });

  it("copes with no French at all", () => {
    const plain = { name: "Welfare", fr: null };
    expect(localise(plain, "fr", TRANSLATABLE.team)).toBe(plain);
  });
});

describe("frErrors", () => {
  it("has a French version of every validation message that can reach a visitor", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync(new URL("../validation.ts", import.meta.url), "utf8"));
    const messages = [...source.matchAll(/"(Please [^"]+|That name is too long\.)"/g)].map((m) => m[1]);
    expect(messages.length).toBeGreaterThan(10);
    for (const message of messages) expect(frErrors[message], message).toBeTruthy();
  });
});
