import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AREAS, PAGES, can, canView, homeFor, roleName } from "../auth";

const overseer = { role: "OVERSEER" } as const;
const everything = [...AREAS, "checkIn", "owner"] as const;

describe("overseer", () => {
  it("opens everything and changes nothing", () => {
    for (const access of everything) {
      expect(canView(overseer, access)).toBe(true);
      expect(can(overseer, access)).toBe(false);
    }
    expect(PAGES.every((page) => canView(overseer, page.access))).toBe(true);
    expect(homeFor(overseer)).toBe("/admin");
    expect(roleName(overseer)).toBe("Overseer");
  });

  it("does not gain edit rights from a team role left on the login", () => {
    expect(can({ ...overseer, teamRole: { access: ["people", "gifts"] } }, "people")).toBe(false);
  });

  it("leaves everyone else seeing only what they could before", () => {
    const media = { role: "DESK", teamRole: { access: ["media"] } } as const;
    for (const access of everything) {
      expect(canView({ ...media, teamRole: { access: [...media.teamRole.access] } }, access)).toBe(access === "media");
      expect(canView({ role: "MEDICAL_LEAD" }, access)).toBe(can({ role: "MEDICAL_LEAD" }, access));
    }
  });
});

describe("server actions", () => {
  const root = join(process.cwd(), "src/app/admin/(panel)");
  const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ f, code: readFileSync(join(root, f), "utf8") }));

  it("never use the guard that lets overseers in", () => {
    const actions = files.filter(({ code }) => /^"use server"/.test(code));
    expect(actions.length).toBeGreaterThan(10);
    for (const { f, code } of actions) {
      expect(code, f).not.toContain("requireViewer");
      // Each exported action checks who is asking.
      expect(code.match(/\brequireAdmin\(/g)?.length ?? 0, f).toBeGreaterThanOrEqual(code.match(/^export async function/gm)!.length);
    }
    for (const { f, code } of files) for (const body of code.split(/^\s+"use server";/m).slice(1)) expect(body.trimStart().split("\n")[0], f).toContain("requireAdmin(");
  });
});
