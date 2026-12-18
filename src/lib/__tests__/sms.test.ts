import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverSms, smsNumber, smsProvider } from "../sms";

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));

describe("sms", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is connected only with both an API key and a sender name", () => {
    vi.stubEnv("BULKSMSLIVE_API_KEY", "");
    vi.stubEnv("SMS_SENDER_NAME", "HHB");
    expect(smsProvider()).toBe("none");
    vi.stubEnv("BULKSMSLIVE_API_KEY", "key");
    expect(smsProvider()).toBe("bulksmslive");
  });

  it("sends the number without the plus, with the key in the header", async () => {
    vi.stubEnv("BULKSMSLIVE_API_KEY", "secret-key");
    vi.stubEnv("SMS_SENDER_NAME", "HHB");
    const fetch = reply(200, { status: 1, msg: "Ok", units: 2, balance: 98 });
    vi.stubGlobal("fetch", fetch);
    expect(await deliverSms("+2348031234567", "Hello")).toEqual({ units: 2, balance: 98 });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.bulksmslive.com/v2/app/sendsms");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret-key");
    expect(JSON.parse(String(init.body))).toEqual({ message: "Hello", sender_name: "HHB", recipients: "2348031234567", forcednd: 1 });
    expect(smsNumber("+2348031234567")).toBe("2348031234567");
  });

  it("explains a refusal", async () => {
    vi.stubEnv("BULKSMSLIVE_API_KEY", "k");
    vi.stubEnv("SMS_SENDER_NAME", "HHB");
    vi.stubGlobal("fetch", reply(200, { status: -7 }));
    await expect(deliverSms("+2348031234567", "Hi")).rejects.toThrow("not enough units");
    vi.stubGlobal("fetch", reply(401, "Unauthenticated"));
    await expect(deliverSms("+2348031234567", "Hi")).rejects.toThrow("API key");
    vi.stubGlobal("fetch", reply(500, "<html>oops</html>"));
    await expect(deliverSms("+2348031234567", "Hi")).rejects.toThrow("unexpected reply");
  });

  it("refuses a sender name over 11 characters", async () => {
    vi.stubEnv("BULKSMSLIVE_API_KEY", "k");
    vi.stubEnv("SMS_SENDER_NAME", "HealingHopeBridge");
    await expect(deliverSms("+2348031234567", "Hi")).rejects.toThrow("11 characters");
  });
});
