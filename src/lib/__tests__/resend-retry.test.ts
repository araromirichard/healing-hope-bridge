import { afterEach, describe, expect, it, vi } from "vitest";
import { deliver, retryDelay } from "../mail/transport";

const email = { to: "ada@example.org", subject: "Hi", text: "Hi", html: "<p>Hi</p>" };

describe("Resend rate limit", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("waits as Retry-After asks, else a little longer each time", () => {
    expect(retryDelay("2", 0)).toBe(2000);
    expect(retryDelay(null, 0)).toBe(1000);
    expect(retryDelay(null, 2)).toBe(3000);
    expect(retryDelay("600", 0)).toBe(10_000);
  });

  it("tries again after a 429 instead of giving up", async () => {
    vi.useFakeTimers();
    vi.stubEnv("MAIL_FROM", "HHB <hhb@example.org>");
    vi.stubEnv("RESEND_API_KEY", "key");
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429, headers: { "retry-after": "1" } }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const sent = deliver(email);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(sent).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("still fails on other refusals", async () => {
    vi.stubEnv("MAIL_FROM", "HHB <hhb@example.org>");
    vi.stubEnv("RESEND_API_KEY", "key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("bad", { status: 422 })));
    await expect(deliver(email)).rejects.toThrow("422");
  });
});
