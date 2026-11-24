import { describe, expect, it } from "vitest";
import { isRateLimited } from "../rate-limit";

describe("isRateLimited", () => {
  it("allows up to the limit within the window, then blocks", () => {
    const key = `test-${Math.random()}`;
    const t = 1_000_000;
    expect(isRateLimited(key, 2, 1000, t)).toBe(false);
    expect(isRateLimited(key, 2, 1000, t + 1)).toBe(false);
    expect(isRateLimited(key, 2, 1000, t + 2)).toBe(true);
  });

  it("allows again once earlier attempts leave the window", () => {
    const key = `test-${Math.random()}`;
    const t = 2_000_000;
    isRateLimited(key, 1, 1000, t);
    expect(isRateLimited(key, 1, 1000, t + 500)).toBe(true);
    expect(isRateLimited(key, 1, 1000, t + 1001)).toBe(false);
  });

  it("counts each key separately", () => {
    const t = 3_000_000;
    isRateLimited("a-only", 1, 1000, t);
    expect(isRateLimited("b-only", 1, 1000, t)).toBe(false);
  });
});
