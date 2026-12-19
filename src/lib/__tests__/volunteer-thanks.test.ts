import { describe, expect, it } from "vitest";
import { templates } from "../mail/templates";

const outreach = { title: "Blood Donation Drive", date: "Sat, 19 December 2026", time: "8:00 am", venue: "Living Springs", slug: "drive" };

describe("volunteer thank-you email", () => {
  it("thanks them by first name and names their station", () => {
    const email = templates.volunteerThankYou({ fullName: "Ada Obi", station: "Media", outreach }, "en");
    expect(email.subject).toBe("Thank you for serving at Blood Donation Drive");
    expect(email.heading).toBe("Thank you, Ada.");
    expect(email.paragraphs[0]).toContain("serving with Media");
  });

  it("reads well without a station, and in French", () => {
    expect(templates.volunteerThankYou({ fullName: "Ada Obi", station: null, outreach }, "en").paragraphs[0]).toBe("Thank you for giving your time as a volunteer at Blood Donation Drive.");
    expect(templates.volunteerThankYou({ fullName: "Ada Obi", station: "Media", outreach }, "fr").subject).toBe("Merci d’avoir servi à Blood Donation Drive");
  });
});
