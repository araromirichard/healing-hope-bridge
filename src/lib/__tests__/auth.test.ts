import { describe, expect, it } from "vitest";
import { AREAS, can, homeFor, roleName } from "../auth";

const media = { name: "Media", access: ["media", "results"] };

describe("can", () => {
  it("lets the super admin do everything", () => {
    for (const access of [...AREAS, "checkIn", "owner"] as const) expect(can({ role: "OWNER" }, access)).toBe(true);
  });

  it("lets the medical lead check in donors and register patients, and nothing else", () => {
    expect(can({ role: "MEDICAL_LEAD" }, "checkIn")).toBe(true);
    expect(can({ role: "MEDICAL_LEAD" }, "patients")).toBe(true);
    for (const access of ["people", "media", "owner"] as const) expect(can({ role: "MEDICAL_LEAD" }, access)).toBe(false);
  });

  it("gives a team role exactly the areas ticked for it", () => {
    expect(can({ role: "DESK", teamRole: media }, "media")).toBe(true);
    expect(can({ role: "DESK", teamRole: media }, "results")).toBe(true);
    expect(can({ role: "DESK", teamRole: media }, "patients")).toBe(false);
  });

  it("opens the dashboard to roles ticked for it, and to anyone with People access", () => {
    expect(can({ role: "DESK", teamRole: { access: ["media", "dashboard"] } }, "dashboard")).toBe(true);
    expect(can({ role: "DESK", teamRole: { access: ["media", "dashboard"] } }, "people")).toBe(false);
    expect(can({ role: "DESK", teamRole: { access: ["people"] } }, "dashboard")).toBe(true);
    expect(can({ role: "DESK", teamRole: media }, "dashboard")).toBe(false);
  });

  it("never lets a team role check in donors or reach owner pages, whatever is stored", () => {
    const sneaky = { name: "Sneaky", access: ["checkIn", "owner", "patients"] };
    expect(can({ role: "DESK", teamRole: sneaky }, "checkIn")).toBe(false);
    expect(can({ role: "DESK", teamRole: sneaky }, "owner")).toBe(false);
    expect(can({ role: "DESK", teamRole: sneaky }, "patients")).toBe(true);
  });

  it("limits admins without a team role, and old coordinators, to registering patients", () => {
    for (const role of ["DESK", "COORDINATOR"] as const) {
      expect(can({ role }, "patients")).toBe(true);
      expect(can({ role }, "checkIn")).toBe(false);
      expect(can({ role }, "people")).toBe(false);
    }
  });
});

describe("homeFor and roleName", () => {
  it("sends each login to the first page it can use", () => {
    expect(homeFor({ role: "OWNER" })).toBe("/admin");
    expect(homeFor({ role: "MEDICAL_LEAD" })).toBe("/admin/check-in");
    expect(homeFor({ role: "DESK" })).toBe("/admin/patients");
    expect(homeFor({ role: "DESK", teamRole: media })).toBe("/admin/impact");
    expect(homeFor({ role: "DESK", teamRole: { access: [] } })).toBe("/admin/account");
  });

  it("names built-in roles and team roles", () => {
    expect(roleName({ role: "OWNER" })).toBe("Super admin");
    expect(roleName({ role: "DESK", teamRole: media })).toBe("Media");
    expect(roleName({ role: "DESK" })).toBe("Admin");
  });
});
