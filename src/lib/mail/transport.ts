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

/** Sends one email. Throws when the provider refuses it or cannot be reached. */
export async function deliver(email: OutgoingEmail): Promise<void> {
  const from = process.env.MAIL_FROM!;
  const replyTo = process.env.MAIL_REPLY_TO || undefined;

  switch (mailProvider()) {
    case "resend": {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text, html: email.html, ...(replyTo ? { reply_to: replyTo } : {}) }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`Resend refused the email (${response.status}): ${(await response.text()).slice(0, 200)}`);
      return;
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
