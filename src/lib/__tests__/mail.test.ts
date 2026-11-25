import { afterEach, describe, expect, it } from "vitest";
import { renderEmail, templates } from "../mail/templates";
import { mailProvider } from "../mail/transport";
import { parseAddresses } from "../messaging";
import { hashToken } from "../password-reset";

const outreach = { title: "Blood Donation Drive", date: "Saturday, 19 December 2026", time: "8:00 am", venue: "Living Springs", slug: "blood-drive" };

describe("mailProvider", () => {
  const keys = ["MAIL_FROM", "RESEND_API_KEY", "SMTP_HOST"] as const;
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  afterEach(() => {
    for (const k of keys) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]);
  });
  const set = (values: Partial<Record<(typeof keys)[number], string>>) => {
    for (const k of keys) delete process.env[k];
    Object.assign(process.env, values);
  };

  it("is off until a sender address and a provider are both set", () => {
    set({});
    expect(mailProvider()).toBe("none");
    set({ RESEND_API_KEY: "key" });
    expect(mailProvider()).toBe("none");
    set({ MAIL_FROM: "HHB <hhb@example.org>" });
    expect(mailProvider()).toBe("none");
  });

  it("uses Resend when its key is set, otherwise a mail server", () => {
    set({ MAIL_FROM: "a@b.org", RESEND_API_KEY: "key", SMTP_HOST: "mail.b.org" });
    expect(mailProvider()).toBe("resend");
    set({ MAIL_FROM: "a@b.org", SMTP_HOST: "mail.b.org" });
    expect(mailProvider()).toBe("smtp");
  });
});

describe("templates", () => {
  it("confirms a sign-up in English and in French", () => {
    const data = { fullName: "Ada Obi", reference: "HHB-4F7KQ2", parts: ["Donate blood"], outreach };
    const en = templates.signupConfirmation(data, "en");
    expect(en.subject).toContain("You're signed up");
    expect(en.heading).toBe("Thank you, Ada.");
    expect(en.paragraphs.join(" ")).toContain("HHB-4F7KQ2");
    expect(en.action?.url).toMatch(/\/thanks\/HHB-4F7KQ2$/);

    const fr = templates.signupConfirmation(data, "fr");
    expect(fr.subject).toContain("Votre inscription");
    expect(fr.heading).toBe("Merci, Ada.");
  });

  it("gives a blood donor a registration email with their ID, its QR code and what to do on the day", () => {
    const data = { fullName: "Ada Obi", reference: "HHB-4F7KQ2", parts: ["Donate blood"], outreach, donorNumber: "CGMI-BD-2026-1007" };
    const content = templates.signupConfirmation(data, "en");
    expect(content.subject).toBe("Blood Donation Registration - CGMI-BD-2026-1007");
    expect(content.paragraphs[0]).toBe("Dear Ada Obi,");
    expect(content.highlight).toMatchObject({ label: "Your donor registration ID", value: "CGMI-BD-2026-1007", caption: "Keep this ID and QR code available on the event day." });
    expect(content.highlight?.image?.url).toMatch(/\/donor-qr\/CGMI-BD-2026-1007$/);
    expect(content.steps?.title).toBe("Important instructions");
    expect(content.steps?.items).toHaveLength(4);

    const email = renderEmail(content);
    expect(email.text).toContain("Your donor registration ID: CGMI-BD-2026-1007");
    expect(email.text).toContain("1. Keep your donor registration ID safe.");
    expect(email.text).toContain("Registration does not guarantee medical eligibility");
    expect(email.html).toContain("/donor-qr/CGMI-BD-2026-1007");
    expect(email.html).toContain("<ol");

    const fr = templates.signupConfirmation(data, "fr");
    expect(fr.subject).toBe("Inscription au don de sang - CGMI-BD-2026-1007");
    expect(fr.steps?.items).toHaveLength(4);
  });

  it("keeps the ordinary confirmation for everyone else, and the ID in a donor's reminder", () => {
    const data = { fullName: "Ada Obi", reference: "HHB-4F7KQ2", parts: ["Volunteer"], outreach };
    const plain = templates.signupConfirmation(data, "en");
    expect(plain.highlight).toBeUndefined();
    expect(renderEmail(plain).text).not.toContain("registration ID");
    expect(renderEmail(templates.reminder({ fullName: "Ada Obi", reference: "HHB-4F7KQ2", outreach, donorNumber: "CGMI-BD-2026-1007" }, "en")).text).toContain("CGMI-BD-2026-1007");
  });

  it("still makes sense when no outreach is open", () => {
    const content = templates.signupConfirmation({ fullName: "Ada Obi", reference: "HHB-4F7KQ2", parts: ["Volunteer"], outreach: null }, "en");
    expect(content.paragraphs[0]).toContain("before the next outreach");
  });

  it("alerts the team without putting contact details in the email", () => {
    const content = templates.teamSignupAlert({ fullName: "Ada Obi", personId: "abc123", parts: ["Volunteer"], outreachTitle: "Blood Donation Drive" });
    const { text } = renderEmail(content);
    expect(text).toContain("Ada Obi signed up for Blood Donation Drive.");
    expect(text).toContain("/admin/people/abc123");
    expect(text).not.toMatch(/\+234|0803/);
  });

  it("tells a team member how long a reset link lasts", () => {
    const content = templates.passwordReset({ name: "Olu Owner", url: "https://example.org/admin/reset/token", minutes: 60 });
    expect(renderEmail(content).text).toContain("for 60 minutes");
  });
});

describe("renderEmail", () => {
  it("gives a subject, a plain-text version and an HTML version", () => {
    const email = renderEmail(templates.reminder({ fullName: "Ada Obi", reference: "HHB-4F7KQ2", outreach }, "en"));
    expect(email.subject).toBe("Reminder: Blood Donation Drive is on Saturday, 19 December 2026");
    expect(email.text).toContain("Outreach details: ");
    expect(email.html).toContain("<h1");
    expect(email.html).toContain("See you soon, Ada.");
  });

  it("escapes anything a visitor typed, so it cannot become markup", () => {
    const email = renderEmail(templates.teamEnquiryAlert({ kind: "CONTACT", name: '<img src=x onerror="alert(1)">', organisation: null, message: "<script>alert(1)</script> & more" }));
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; more");
    // The plain-text version keeps it exactly as typed.
    expect(email.text).toContain("<script>alert(1)</script> & more");
  });
});

describe("parseAddresses", () => {
  it("keeps valid addresses once each, lower-cased", () => {
    expect(parseAddresses(" A@x.org, b@y.org;a@X.org\nnot-an-address  c@z ")).toEqual(["a@x.org", "b@y.org"]);
    expect(parseAddresses("")).toEqual([]);
  });

  it("caps the list", () => {
    expect(parseAddresses(Array.from({ length: 30 }, (_, i) => `p${i}@x.org`).join(","))).toHaveLength(10);
  });
});

describe("hashToken", () => {
  it("is stable, and never the token itself", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe(hashToken("abd"));
    expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
  });
});
