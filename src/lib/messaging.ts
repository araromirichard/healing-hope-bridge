import { db } from "./db";
import { type EmailContent, type TemplateName, renderEmail } from "./mail/templates";
import { deliver, mailProvider } from "./mail/transport";
import { getSettings } from "./settings";
import { deliverSms, smsProvider } from "./sms";

export type MessageStatus = "sent" | "failed" | "not-sent";

type Logged = { personId?: string | null; channel: string; template: string; recipient: string; body: string; status: MessageStatus };

async function log(entry: Logged) {
  try {
    await db.messageLog.create({ data: { ...entry, personId: entry.personId ?? null } });
  } catch (error) {
    console.error("Could not write message log", error);
  }
}

/**
 * Sends an email and records it in the message log. Never throws: a failed
 * message must not lose a sign-up or break an action.
 *
 * With no mail provider connected the email is only recorded ("not-sent"),
 * which is how local development and the tests see what would have gone out.
 */
export async function sendEmail(options: { to: string; template: TemplateName; content: EmailContent; personId?: string | null; secret?: boolean }): Promise<MessageStatus> {
  const email = renderEmail(options.content);
  const provider = mailProvider();
  let status: MessageStatus = "not-sent";

  if (provider !== "none") {
    try {
      await deliver({ to: options.to, ...email });
      status = "sent";
    } catch (error) {
      status = "failed";
      console.error(`Email ${options.template} to ${options.to} failed`, error);
    }
  }

  // Once email is connected, an email with a secret link (password reset) is
  // logged without the link, whether or not it was delivered. With no provider
  // the link is kept, so a developer or a test can follow it.
  const body = options.secret && status !== "not-sent" ? `${email.subject}\n\n(The link in this email is not kept in the log.)` : `${email.subject}\n\n${email.text}`;
  await log({ personId: options.personId, channel: provider === "none" ? "log" : `email:${provider}`, template: options.template, recipient: options.to, body, status });
  return status;
}

/**
 * Texts someone and records it in the message log. Never throws. With no SMS
 * provider connected the text is only recorded ("not-sent"), so the log shows
 * the team who still needs a call or a text.
 */
export async function sendSms(message: { personId?: string | null; recipient: string | null; template: string; body: string }): Promise<MessageStatus> {
  // Someone with no phone on record (a volunteer added by email) cannot be texted.
  if (!message.recipient) return "not-sent";
  const recipient = message.recipient;
  const provider = smsProvider();
  let status: MessageStatus = "not-sent";
  if (provider !== "none") {
    try {
      await deliverSms(recipient, message.body);
      status = "sent";
    } catch (error) {
      status = "failed";
      console.error(`SMS ${message.template} to ${message.recipient} failed`, error);
    }
  }
  await log({ ...message, recipient, channel: provider === "none" ? "log" : `sms:${provider}`, status });
  return status;
}

/** The team addresses that receive alerts, from Settings. */
export async function alertRecipients(): Promise<string[]> {
  return parseAddresses((await getSettings()).alertEmails);
}

/** Splits "a@x.org, b@y.org" into addresses, dropping anything that is not one. */
export function parseAddresses(value: string): string[] {
  const seen = new Set<string>();
  for (const part of value.split(/[\s,;]+/)) {
    const address = part.trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) seen.add(address);
  }
  return [...seen].slice(0, 10);
}

/** Emails every alert recipient. Used for sign-ups and enquiries. */
export async function alertTeam(template: TemplateName, content: EmailContent) {
  for (const to of await alertRecipients()) await sendEmail({ to, template, content });
}
