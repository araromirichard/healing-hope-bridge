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
  /** A boxed code to keep, such as a donor registration ID, with its QR code. */
  highlight?: { label: string; value: string; image?: { url: string; alt: string }; caption?: string };
  /** Numbered instructions under their own heading. */
  steps?: { title: string; items: string[] };
  /** Paragraphs after the box and the instructions. */
  closing?: string[];
  /** The last lines of the message: who it is from, then a short motto. */
  signOff?: { name: string; motto?: string };
  action?: { label: string; url: string };
  footnote?: string;
};

const link = (path: string) => `${SITE_URL}${path}`;
const first = (fullName: string) => fullName.trim().split(/\s+/)[0];

type OutreachInfo = { title: string; date: string; time: string; venue: string; slug: string };

const CHURCH = "Church of God Mission International, Living Springs";

/**
 * The registration email for a blood donor: their ID in a box with its QR
 * code, and what to do on the day. Other things they signed up for at the same
 * time are listed under it.
 */
function donorRegistration(data: { fullName: string; reference: string; parts: string[]; outreach: OutreachInfo | null; donorNumber: string }, locale: Locale): EmailContent {
  const o = data.outreach;
  const image = { url: link(`/donor-qr/${data.donorNumber}`), alt: data.donorNumber };
  if (locale === "fr") {
    return {
      subject: `Inscription au don de sang - ${data.donorNumber}`,
      heading: SITE_NAME,
      paragraphs: [
        `Bonjour ${data.fullName.trim()},`,
        o ? `Merci de votre intérêt pour le don de sang lors de ${o.title}, le ${o.date} à ${o.time}, ${o.venue}.` : "Merci de votre intérêt pour notre collecte de sang.",
        "Votre inscription a bien été reçue.",
      ],
      highlight: { label: "Votre identifiant de donneur", value: data.donorNumber, image, caption: "Gardez cet identifiant et ce code QR à portée de main le jour de la collecte." },
      steps: {
        title: "Consignes importantes",
        items: [
          "Conservez précieusement votre identifiant de donneur.",
          "Présentez votre identifiant et votre nom complet au bureau de vérification.",
          "L’examen médical sera réalisé par du personnel de santé qualifié.",
          "Votre identifiant servira à vérifier votre inscription et à enregistrer la remise de votre colis.",
        ],
      },
      closing: ["L’inscription ne garantit ni l’aptitude médicale au don, ni qu’un don a eu lieu.", "Merci de soutenir cette initiative qui sauve des vies."],
      signOff: { name: CHURCH, motto: "Ensemble, nous pouvons sauver des vies." },
      list: data.parts.length > 1 ? data.parts : undefined,
      action: { label: "Voir mon inscription", url: link(`/thanks/${data.reference}`) },
      footnote: "Vous recevez cet e-mail parce que vous vous êtes inscrit sur notre site. Pour faire corriger ou supprimer vos informations, répondez à ce message.",
    };
  }
  return {
    subject: `Blood Donation Registration - ${data.donorNumber}`,
    heading: SITE_NAME,
    paragraphs: [
      `Dear ${data.fullName.trim()},`,
      o ? `Thank you for expressing interest in giving blood at ${o.title} on ${o.date} at ${o.time}, ${o.venue}.` : "Thank you for expressing interest in giving blood at our next blood donation drive.",
      "Your registration has been received successfully.",
    ],
    highlight: { label: "Your donor registration ID", value: data.donorNumber, image, caption: "Keep this ID and QR code available on the event day." },
    steps: {
      title: "Important instructions",
      items: [
        "Keep your donor registration ID safe.",
        "Present your ID and full name at the verification desk.",
        "Medical screening will be conducted by qualified healthcare personnel.",
        "Your ID will be used to verify your registration and record package collection.",
      ],
    },
    closing: ["Registration does not guarantee medical eligibility or confirm that a donation has taken place.", "Thank you for supporting this life-saving initiative."],
    signOff: { name: CHURCH, motto: "Together, we can save lives." },
    list: data.parts.length > 1 ? data.parts : undefined,
    action: { label: "See my sign-up", url: link(`/thanks/${data.reference}`) },
    footnote: "You are receiving this because you signed up on our website. To have your details corrected or removed, reply to this email.",
  };
}

export const templates = {
  /** To someone who has just signed up and gave an email address. */
  signupConfirmation(data: { fullName: string; reference: string; parts: string[]; outreach: OutreachInfo | null; donorNumber?: string | null }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (data.donorNumber) return donorRegistration({ ...data, donorNumber: data.donorNumber }, locale);
    if (locale === "fr") {
      return {
        subject: `Votre inscription à ${SITE_NAME}`,
        heading: `Merci, ${first(data.fullName)}.`,
        paragraphs: [
          o ? `Votre inscription est enregistrée pour ${o.title}, le ${o.date} à ${o.time}, ${o.venue}.` : "Votre inscription est enregistrée. L’équipe vous contactera avant la prochaine campagne.",
          `Votre référence est ${data.reference}. Conservez-la : elle pourra vous être demandée à l’accueil.`,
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
      ],
      list: data.parts,
      action: { label: "See my sign-up", url: link(`/thanks/${data.reference}`) },
      footnote: "You are receiving this because you signed up on our website. To have your details corrected or removed, reply to this email.",
    };
  },

  /**
   * To a donor who registered on the website and on the church's Google Form, and so was
   * emailed two IDs. The form's is the one kept; this says so, once.
   */
  donorIdChanged(data: { fullName: string; donorNumber: string; previous: string }, locale: Locale): EmailContent {
    const image = { url: link(`/donor-qr/${data.donorNumber}`), alt: data.donorNumber };
    if (locale === "fr") {
      return {
        subject: `Votre identifiant de donneur - ${data.donorNumber}`,
        heading: SITE_NAME,
        paragraphs: [
          `Bonjour ${data.fullName.trim()},`,
          `Vous vous êtes inscrit au don de sang sur notre site et sur notre formulaire Google, et avez donc reçu deux identifiants. Merci d’utiliser celui ci-dessous le jour de la collecte. L’identifiant ${data.previous} n’est plus valable.`,
        ],
        highlight: { label: "Votre identifiant de donneur", value: data.donorNumber, image, caption: "Gardez cet identifiant et ce code QR à portée de main le jour de la collecte." },
        signOff: { name: CHURCH, motto: "Ensemble, nous pouvons sauver des vies." },
        footnote: "Vous recevez cet e-mail parce que vous vous êtes inscrit au don de sang. Pour faire corriger ou supprimer vos informations, répondez à ce message.",
      };
    }
    return {
      subject: `Your donor registration ID - ${data.donorNumber}`,
      heading: SITE_NAME,
      paragraphs: [
        `Dear ${data.fullName.trim()},`,
        `You registered to give blood both on our website and on our Google Form, so you were sent two IDs. Please use the one below on the event day. The ID ${data.previous} is no longer in use.`,
      ],
      highlight: { label: "Your donor registration ID", value: data.donorNumber, image, caption: "Keep this ID and QR code available on the event day." },
      signOff: { name: CHURCH, motto: "Together, we can save lives." },
      footnote: "You are receiving this because you registered to give blood. To have your details corrected or removed, reply to this email.",
    };
  },

  /** The day-before reminder, sent from the dashboard. */
  reminder(data: { fullName: string; reference: string; outreach: OutreachInfo; donorNumber?: string | null }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (locale === "fr") {
      return {
        subject: `Rappel : ${o.title}, le ${o.date}`,
        heading: `À bientôt, ${first(data.fullName)}.`,
        paragraphs: [`Petit rappel : ${o.title} a lieu le ${o.date} à ${o.time}, ${o.venue}.`, `Votre référence est ${data.reference}.`, ...(data.donorNumber ? [`Votre identifiant de donneur est ${data.donorNumber}. Présentez-le au bureau de vérification.`] : [])],
        action: { label: "Détails de la campagne", url: link(`/outreaches/${o.slug}`) },
      };
    }
    return {
      subject: `Reminder: ${o.title} is on ${o.date}`,
      heading: `See you soon, ${first(data.fullName)}.`,
      paragraphs: [`A reminder that ${o.title} is on ${o.date} at ${o.time}, ${o.venue}.`, `Your reference is ${data.reference}.`, ...(data.donorNumber ? [`Your donor registration ID is ${data.donorNumber}. Present it at the verification desk.`] : [])],
      action: { label: "Outreach details", url: link(`/outreaches/${o.slug}`) },
    };
  },

  /**
   * To blood donors shortly before the drive: thanks for volunteering, when and
   * where, their ID and QR code again, and how to prepare. `day` says whether
   * the drive is today or tomorrow when the email goes out, so it can say so.
   */
  donorReminder(data: { fullName: string; donorNumber: string | null; reference: string; outreach: OutreachInfo & { address: string }; day: "today" | "tomorrow" | null; prepare: string[] }, locale: Locale): EmailContent {
    const o = data.outreach;
    const fr = { today: "aujourd’hui", tomorrow: "demain" } as const;
    const whenFr = data.day ? `${fr[data.day]}, ${o.date}` : `le ${o.date}`;
    const whenEn = data.day ? `${data.day}, ${o.date}` : `on ${o.date}`;
    const image = data.donorNumber ? { url: link(`/donor-qr/${data.donorNumber}`), alt: data.donorNumber } : undefined;
    if (locale === "fr") {
      return {
        subject: `Merci, et à ${data.day ? fr[data.day] : "bientôt"} : ${o.title}`,
        heading: SITE_NAME,
        paragraphs: [
          `Bonjour ${data.fullName.trim()},`,
          "Merci de vous être porté volontaire pour donner votre sang. Votre geste peut sauver des vies.",
          `Petit rappel : ${o.title} a lieu ${whenFr} à ${o.time}, ${o.venue}, ${o.address}.`,
        ],
        highlight: data.donorNumber
          ? { label: "Votre identifiant de donneur", value: data.donorNumber, image, caption: "Présentez cet identifiant (ou ce code QR) et votre nom complet au bureau de vérification." }
          : { label: "Votre référence", value: data.reference, caption: "Présentez cette référence et votre nom complet au bureau de vérification." },
        steps: data.prepare.length ? { title: "Pour bien vous préparer", items: data.prepare } : undefined,
        closing: ["L’examen médical sur place détermine si vous pouvez donner ce jour-là.", "Merci encore pour votre générosité. À très vite !"],
        signOff: { name: CHURCH, motto: "Ensemble, nous pouvons sauver des vies." },
        action: { label: "Détails et itinéraire", url: link(`/outreaches/${o.slug}`) },
        footnote: "Vous recevez cet e-mail parce que vous vous êtes inscrit au don de sang. Pour faire corriger ou supprimer vos informations, répondez à ce message.",
      };
    }
    return {
      subject: `Thank you, see you ${data.day ?? "soon"}: ${o.title}`,
      heading: SITE_NAME,
      paragraphs: [
        `Dear ${data.fullName.trim()},`,
        "Thank you for volunteering to give blood. Your donation can save lives, and we are grateful you have chosen to be part of this.",
        `A reminder that ${o.title} is ${whenEn} at ${o.time}, ${o.venue}, ${o.address}.`,
      ],
      highlight: data.donorNumber
        ? { label: "Your donor registration ID", value: data.donorNumber, image, caption: "Show this ID (or the QR code) and your full name at the verification desk." }
        : { label: "Your reference", value: data.reference, caption: "Show this reference and your full name at the verification desk." },
      steps: data.prepare.length ? { title: "How to prepare", items: data.prepare } : undefined,
      closing: ["Medical screening on the day decides whether you can donate.", "Thank you again for your generosity. We look forward to seeing you!"],
      signOff: { name: CHURCH, motto: "Together, we can save lives." },
      action: { label: "Details and directions", url: link(`/outreaches/${o.slug}`) },
      footnote: "You are receiving this because you registered to give blood. To have your details corrected or removed, reply to this email.",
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

  /** To a volunteer after an outreach: thanks, naming the station they served at. */
  volunteerThankYou(data: { fullName: string; station: string | null; outreach: OutreachInfo }, locale: Locale): EmailContent {
    const o = data.outreach;
    if (locale === "fr") {
      return {
        subject: `Merci d’avoir servi à ${o.title}`,
        heading: `Merci, ${first(data.fullName)}.`,
        paragraphs: [
          `Merci d’avoir donné de votre temps comme bénévole à ${o.title}${data.station ? `, au poste ${data.station}` : ""}.`,
          "Votre présence et votre service ont permis à cette journée d’atteindre tant de personnes. Nous en sommes profondément reconnaissants.",
          "Nous espérons vous revoir à la prochaine campagne.",
        ],
        action: { label: "Voir le bilan", url: link(`/outreaches/${o.slug}`) },
      };
    }
    return {
      subject: `Thank you for serving at ${o.title}`,
      heading: `Thank you, ${first(data.fullName)}.`,
      paragraphs: [
        `Thank you for giving your time as a volunteer at ${o.title}${data.station ? `, serving with ${data.station}` : ""}.`,
        "Your presence and service helped the day reach so many people. We are deeply grateful.",
        "We hope to serve alongside you again at the next outreach.",
      ],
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

  /** To someone given a dashboard login: how to sign in, and to change the password they were given. */
  teamLogin(data: { name: string; email: string; password: string; role: string; anyTime: boolean; expires: string; loginUrl: string; accountUrl: string }): EmailContent {
    return {
      subject: `Welcome to the ${SITE_NAME} team`,
      heading: `Welcome, ${first(data.name)}.`,
      paragraphs: [
        `You have been given a login to the ${SITE_NAME} team dashboard, as ${data.role}.`,
        `Email: ${data.email}\nTemporary password: ${data.password}`,
        `This temporary password works until ${data.expires} (24 hours). When you sign in you will be asked to choose your own password straight away; you can also change it any time under My account (${data.accountUrl}).`,
        `${data.anyTime ? "You can sign in at any time." : "The dashboard opens for the team on outreach days, from 8:00 am to 4:00 pm."} Keep your password to yourself: never share your login.`,
      ],
      action: { label: "Sign in", url: data.loginUrl },
      footnote: "If you were not expecting this, reply to this email and let us know.",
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

const paragraph = (text: string) => `<p style="margin:0 0 14px;white-space:pre-line;">${escape(text)}</p>`;

/** The tinted box holding a code to keep, its QR code and a line under it. */
function highlightRow(box: NonNullable<EmailContent["highlight"]>): string {
  return `<tr><td style="padding:4px 28px 18px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7fa;border-radius:12px;">
<tr><td align="center" style="padding:26px 16px 22px;">
<p style="margin:0 0 12px;font-size:13px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:#3f4144;">${escape(box.label)}</p>
<p style="margin:0;font-size:24px;line-height:1.2;font-weight:bold;letter-spacing:.02em;color:#c8141f;">${escape(box.value)}</p>
${box.image ? `<img src="${escape(box.image.url)}" alt="${escape(box.image.alt)}" width="180" height="180" style="display:block;margin:18px auto 0;border:10px solid #ffffff;background:#ffffff;">` : ""}
${box.caption ? `<p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#3f4144;">${escape(box.caption)}</p>` : ""}
</td></tr>
</table>
</td></tr>`;
}

/** Turns content into the subject, a plain-text version and an HTML version. */
export function renderEmail(content: EmailContent): { subject: string; text: string; html: string } {
  const text = [
    content.heading,
    "",
    ...content.paragraphs.flatMap((p) => [p, ""]),
    ...(content.highlight ? [`${content.highlight.label}: ${content.highlight.value}`, ...(content.highlight.caption ? [content.highlight.caption] : []), ""] : []),
    ...(content.steps ? [content.steps.title, ...content.steps.items.map((item, i) => `${i + 1}. ${item}`), ""] : []),
    ...(content.closing ?? []).flatMap((p) => [p, ""]),
    ...(content.signOff ? [content.signOff.name, ...(content.signOff.motto ? [content.signOff.motto] : []), ""] : []),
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
${content.paragraphs.map(paragraph).join("\n")}
</td></tr>
${content.highlight ? highlightRow(content.highlight) : ""}
<tr><td style="padding:0 28px 4px;font-size:16px;line-height:1.55;">
${content.steps ? `<h2 style="margin:6px 0 10px;font-size:17px;line-height:1.3;color:#3f4144;">${escape(content.steps.title)}</h2><ol style="margin:0 0 14px;padding-left:22px;">${content.steps.items.map((item) => `<li style="margin:0 0 6px;">${escape(item)}</li>`).join("")}</ol>` : ""}
${(content.closing ?? []).map(paragraph).join("\n")}
${content.signOff ? `<p style="margin:0 0 6px;font-weight:bold;">${escape(content.signOff.name)}</p>${content.signOff.motto ? `<p style="margin:0 0 14px;font-style:italic;">${escape(content.signOff.motto)}</p>` : ""}` : ""}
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
