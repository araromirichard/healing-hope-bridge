import { describe, expect, it } from "vitest";
import { hasRole } from "../auth";

describe("hasRole", () => {
  it("lets each role do what the roles below it can", () => {
    expect(hasRole({ role: "OWNER" }, "OWNER")).toBe(true);
    expect(hasRole({ role: "OWNER" }, "DESK")).toBe(true);
    expect(hasRole({ role: "COORDINATOR" }, "DESK")).toBe(true);
    expect(hasRole({ role: "COORDINATOR" }, "COORDINATOR")).toBe(true);
    expect(hasRole({ role: "DESK" }, "DESK")).toBe(true);
  });

  it("stops a role reaching above itself", () => {
    expect(hasRole({ role: "DESK" }, "COORDINATOR")).toBe(false);
    expect(hasRole({ role: "DESK" }, "OWNER")).toBe(false);
    expect(hasRole({ role: "COORDINATOR" }, "OWNER")).toBe(false);
  });
});
