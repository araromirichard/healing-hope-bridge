import type { Locale } from "../i18n/fill";
import { SITE_NAME, SITE_URL } from "../site";

/**
 * Every email the site sends. To add one, add a function here that returns an
 * EmailContent, then call sendEmail() with it: the layout, the plain-text
 * version and the message log are taken care of.
 *
 * Emails to people who signed up are written in the language they used the
 * site in. Emails to the team are in English, like the dashboard.
 */
export type EmailContent = {
  subject: string;
  heading: string;
  /** Plain paragraphs. No HTML: everything is escaped when rendered. */
  paragraphs: string[];
  /** Short lines shown as a list, such as what someone signed up for. */
  list?: string[];
  action?: { label: string; url: string };
  footnote?: string;
};

const link = (path: string) => `${SITE_URL}${path}`;
const first = (fullName: string) => fullName.trim().split(/\s+/)[0];

type OutreachInfo = { title: string; date: string; time: string; venue: string; slug: string };

export const templates = {
  /** To someone who has just signed up and gave an email address. */
  signupConfirmation(data: { fullName: string; reference: string; parts: string[]; outreach: OutreachInfo | null; donorNumber?: string | null }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (locale === "fr") {
      return {
        subject: `Votre inscription à ${SITE_NAME}`,
        heading: `Merci, ${first(data.fullName)}.`,
        paragraphs: [
          o ? `Votre inscription est enregistrée pour ${o.title}, le ${o.date} à ${o.time}, ${o.venue}.` : "Votre inscription est enregistrée. L’équipe vous contactera avant la prochaine campagne.",
          `Votre référence est ${data.reference}. Conservez-la : elle pourra vous être demandée à l’accueil.`,
          ...(data.donorNumber ? [`Votre numéro d’inscription de donneur de sang est ${data.donorNumber}. Gardez-le précieusement : l’équipe de l’hôpital qui réalise le don vous le demandera le jour même.`] : []),
        ],
        list: data.parts,
        action: { label: "Voir mon inscription", url: link(`/thanks/${data.reference}`) },
        footnote: "Vous recevez cet e-mail parce que vous vous êtes inscrit sur notre site. Pour faire corriger ou supprimer vos informations, répondez à ce message.",
      };
    }
    return {
      subject: `You're signed up: ${SITE_NAME}`,
      heading: `Thank you, ${first(data.fullName)}.`,
      paragraphs: [
        o ? `You are signed up for ${o.title} on ${o.date} at ${o.time}, ${o.venue}.` : "You are signed up. The team will be in touch before the next outreach.",
        `Your reference is ${data.reference}. Keep it: you may be asked for it at the desk.`,
        ...(data.donorNumber ? [`Your blood donor registration number is ${data.donorNumber}. Please keep it safe: the hospital team carrying out the donation will ask for it on the day.`] : []),
      ],
      list: data.parts,
      action: { label: "See my sign-up", url: link(`/thanks/${data.reference}`) },
      footnote: "You are receiving this because you signed up on our website. To have your details corrected or removed, reply to this email.",
    };
  },

  /** The day-before reminder, sent from the dashboard. */
  reminder(data: { fullName: string; reference: string; outreach: OutreachInfo; donorNumber?: string | null }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (locale === "fr") {
      return {
        subject: `Rappel : ${o.title}, le ${o.date}`,
        heading: `À bientôt, ${first(data.fullName)}.`,
        paragraphs: [`Petit rappel : ${o.title} a lieu le ${o.date} à ${o.time}, ${o.venue}.`, `Votre référence est ${data.reference}.`, ...(data.donorNumber ? [`Votre numéro d’inscription de donneur de sang est ${data.donorNumber}. L’équipe de l’hôpital vous le demandera.`] : [])],
        action: { label: "Détails de la campagne", url: link(`/outreaches/${o.slug}`) },
      };
    }
    return {
      subject: `Reminder: ${o.title} is on ${o.date}`,
      heading: `See you soon, ${first(data.fullName)}.`,
      paragraphs: [`A reminder that ${o.title} is on ${o.date} at ${o.time}, ${o.venue}.`, `Your reference is ${data.reference}.`, ...(data.donorNumber ? [`Your blood donor registration number is ${data.donorNumber}. The hospital team will ask for it.`] : [])],
      action: { label: "Outreach details", url: link(`/outreaches/${o.slug}`) },
    };
  },

  /** After an outreach, to those who came or served. */
  thankYou(data: { fullName: string; outreach: OutreachInfo }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (locale === "fr") {
      return {
        subject: `Merci d’avoir participé à ${o.title}`,
        heading: `Merci, ${first(data.fullName)}.`,
        paragraphs: [`Merci d’avoir pris part à ${o.title}. Ce que vous avez donné a fait une vraie différence.`],
        action: { label: "Voir le bilan", url: link(`/outreaches/${o.slug}`) },
      };
    }
    return {
      subject: `Thank you for being part of ${o.title}`,
      heading: `Thank you, ${first(data.fullName)}.`,
      paragraphs: [`Thank you for being part of ${o.title}. What you gave made a real difference.`],
      action: { label: "See how it went", url: link(`/outreaches/${o.slug}`) },
    };
  },

  /** To the team, when someone signs up. Names what they chose, not their contact details. */
  teamSignupAlert(data: { fullName: string; personId: string; parts: string[]; outreachTitle: string | null }): EmailContent {
    return {
      subject: `New sign-up: ${data.fullName}`,
      heading: "Someone has signed up.",
      paragraphs: [`${data.fullName} signed up${data.outreachTitle ? ` for ${data.outreachTitle}` : ""}.`],
      list: data.parts,
      action: { label: "Open in the dashboard", url: link(`/admin/people/${data.personId}`) },
      footnote: "Their contact details are in the dashboard. Change who receives these alerts under Settings.",
    };
  },

  /** To the team, when a contact or partner message arrives. */
  teamEnquiryAlert(data: { kind: "PARTNER" | "CONTACT"; name: string; organisation: string | null; message: string }): EmailContent {
    return {
      subject: data.kind === "PARTNER" ? `New partner enquiry from ${data.organisation ?? data.name}` : `New message from ${data.name}`,
      heading: data.kind === "PARTNER" ? "A partner enquiry has arrived." : "A message has arrived.",
      paragraphs: [`From ${data.name}${data.organisation ? `, ${data.organisation}` : ""}:`, data.message],
      action: { label: "Reply from the dashboard", url: link("/admin/enquiries") },
      footnote: "Their contact details are in the dashboard. Change who receives these alerts under Settings.",
    };
  },

  /** To a team member who asked to reset their dashboard password. */
  passwordReset(data: { name: string; url: string; minutes: number }): EmailContent {
    return {
      subject: `Reset your ${SITE_NAME} password`,
      heading: `Hello ${first(data.name)},`,
      paragraphs: [`Someone asked to reset the password for your ${SITE_NAME} team login. If that was you, choose a new password with the button below.`, `The link works once and for ${data.minutes} minutes.`],
      action: { label: "Choose a new password", url: data.url },
      footnote: "If you did not ask for this, ignore this email: your password stays as it is.",
    };
  },

  /** Sent from Settings to check the connection. */
  test(data: { sentBy: string }): EmailContent {
    return {
      subject: `Test email from ${SITE_NAME}`,
      heading: "Email is working.",
      paragraphs: [`This test was sent by ${data.sentBy} from the dashboard's Settings page. If you are reading it, the site can send email.`],
    };
  },
};

export type TemplateName = keyof typeof templates;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Turns content into the subject, a plain-text version and an HTML version. */
export function renderEmail(content: EmailContent): { subject: string; text: string; html: string } {
  const text = [
    content.heading,
    "",
    ...content.paragraphs.flatMap((p) => [p, ""]),
    ...(content.list?.length ? [...content.list.map((item) => `- ${item}`), ""] : []),
    ...(content.action ? [`${content.action.label}: ${content.action.url}`, ""] : []),
    ...(content.footnote ? [content.footnote, ""] : []),
    `${SITE_NAME}, an outreach of Church of God Mission Int'l, Living Springs`,
    SITE_URL,
  ].join("\n");

  // Tables and inline styles, because that is what email programs render reliably.
  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f3f7fa;font-family:Arial,Helvetica,sans-serif;color:#1d2430;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7fa;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="padding:24px 28px 8px;"><img src="${SITE_URL}/hhb-logo.png" alt="${escape(SITE_NAME)}" width="150" style="display:block;border:0;height:auto;"></td></tr>
<tr><td style="padding:8px 28px 4px;"><h1 style="margin:0;font-size:22px;line-height:1.25;color:#3f4144;">${escape(content.heading)}</h1></td></tr>
<tr><td style="padding:8px 28px 4px;font-size:16px;line-height:1.55;">
${content.paragraphs.map((p) => `<p style="margin:0 0 14px;white-space:pre-line;">${escape(p)}</p>`).join("\n")}
${content.list?.length ? `<ul style="margin:0 0 14px;padding-left:20px;">${content.list.map((item) => `<li style="margin:0 0 4px;">${escape(item)}</li>`).join("")}</ul>` : ""}
</td></tr>
${content.action ? `<tr><td style="padding:6px 28px 22px;"><a href="${escape(content.action.url)}" style="display:inline-block;background:#c8141f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 22px;border-radius:999px;">${escape(content.action.label)}</a></td></tr>` : ""}
${content.footnote ? `<tr><td style="padding:0 28px 20px;font-size:13px;line-height:1.5;color:#5b6472;">${escape(content.footnote)}</td></tr>` : ""}
<tr><td style="padding:16px 28px;background:#1d2430;font-size:13px;line-height:1.5;color:#cfd6de;">${escape(SITE_NAME)}, an outreach of Church of God Mission Int'l, Living Springs<br><a href="${SITE_URL}" style="color:#ffffff;">${SITE_URL.replace(/^https?:\/\//, "")}</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: content.subject, text, html };
}
