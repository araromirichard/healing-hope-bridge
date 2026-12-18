import nodemailer from "nodemailer";

/**
 * How email leaves the site. Chosen by which settings are present:
 *
 * - "resend": RESEND_API_KEY and MAIL_FROM are set. Needs the sending domain
 *   verified with Resend.
 * - "smtp": SMTP_HOST and MAIL_FROM are set. Works with any mailbox, such as
 *   one on the church's own mail server.
 * - "none": nothing is connected. Emails are written to the message log only,
 *   which is what local development and the tests rely on.
 */
export type MailProvider = "resend" | "smtp" | "none";

export function mailProvider(): MailProvider {
  if (!process.env.MAIL_FROM) return "none";
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST) return "smtp";
  return "none";
}

export const PROVIDER_NAMES: Record<MailProvider, string> = { resend: "Resend", smtp: "a mail server (SMTP)", none: "nothing" };

export type OutgoingEmail = { to: string; subject: string; text: string; html: string };

const RATE_LIMIT_RETRIES = 6;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How long to wait after a 429: what Retry-After says (in seconds), else 1s, 2s, 3s… */
export function retryDelay(retryAfter: string | null, attempt: number): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 10) * 1000 : (attempt + 1) * 1000;
}

/** Sends one email. Throws when the provider refuses it or cannot be reached. */
export async function deliver(email: OutgoingEmail): Promise<void> {
  const from = process.env.MAIL_FROM!;
  const replyTo = process.env.MAIL_REPLY_TO || undefined;

  switch (mailProvider()) {
    case "resend": {
      const body = JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text, html: email.html, ...(replyTo ? { reply_to: replyTo } : {}) });
      // Resend accepts only a few emails a second. When a reminder to everyone
      // goes over that, it answers 429: wait as it asks, then try again.
      for (let attempt = 0; ; attempt++) {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body,
          signal: AbortSignal.timeout(15_000),
        });
        if (response.ok) return;
        if (response.status === 429 && attempt < RATE_LIMIT_RETRIES) {
          await sleep(retryDelay(response.headers.get("retry-after"), attempt));
          continue;
        }
        throw new Error(`Resend refused the email (${response.status}): ${(await response.text()).slice(0, 200)}`);
      }
    }
    case "smtp": {
      const port = Number(process.env.SMTP_PORT) || 587;
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        connectionTimeout: 15_000,
        socketTimeout: 15_000,
      });
      await transport.sendMail({ from, to: email.to, replyTo, subject: email.subject, text: email.text, html: email.html });
      return;
    }
    case "none":
      throw new Error("No mail provider is connected.");
  }
}
