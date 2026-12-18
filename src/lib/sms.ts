/**
 * How text messages leave the site. BulkSMSLive (bulksmslive.com), with an API
 * key from its dashboard (Profile summary → Get API Key), when both of these
 * are set:
 *
 * - BULKSMSLIVE_API_KEY
 * - SMS_SENDER_NAME: the approved sender name, at most 11 characters, e.g. HHB
 *
 * Otherwise nothing is sent and messages are only recorded in the message log.
 */
export type SmsProvider = "bulksmslive" | "none";

export function smsProvider(): SmsProvider {
  return process.env.BULKSMSLIVE_API_KEY && process.env.SMS_SENDER_NAME ? "bulksmslive" : "none";
}

/** BulkSMSLive's status codes, from its HTTP API 2.0 document. */
const STATUS: Record<string, string> = {
  "-2": "invalid parameter",
  "-3": "account suspended",
  "-4": "invalid sender name",
  "-5": "invalid message content",
  "-6": "invalid recipient",
  "-7": "not enough units on the account",
  "-10": "unknown error",
};

/** +2348031234567 → 2348031234567, the form BulkSMSLive expects. */
export const smsNumber = (phone: string) => phone.replace(/^\+/, "");

/** Sends one text. Throws when BulkSMSLive refuses it or cannot be reached. */
export async function deliverSms(to: string, message: string): Promise<{ units?: number; balance?: number }> {
  const sender = process.env.SMS_SENDER_NAME!.trim();
  if (sender.length > 11) throw new Error("SMS_SENDER_NAME must be 11 characters or fewer.");

  const response = await fetch("https://api.bulksmslive.com/v2/app/sendsms", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.BULKSMSLIVE_API_KEY}`, Accept: "application/json", "Content-Type": "application/json" },
    // forcednd: also reaches numbers on the do-not-disturb list (MTN charges 2 units for these).
    body: JSON.stringify({ message, sender_name: sender, recipients: smsNumber(to), forcednd: 1 }),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 401) throw new Error("BulkSMSLive did not accept the API key (401).");

  const text = await response.text();
  let body: { status?: number | string; msg?: string; units?: number; balance?: number; Units?: number; Balance?: number } = {};
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`BulkSMSLive sent an unexpected reply (${response.status}): ${text.slice(0, 200)}`);
  }
  if (String(body.status) !== "1") {
    const code = String(body.status ?? response.status);
    throw new Error(`BulkSMSLive refused the text (${code}: ${body.msg ?? STATUS[code] ?? "no reason given"}).`);
  }
  return { units: body.units ?? body.Units, balance: body.balance ?? body.Balance };
}
