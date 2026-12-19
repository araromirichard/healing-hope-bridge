import { describe, expect, it } from "vitest";
import { displayPhone, normalisePhone } from "../phone";
import { isRateLimited } from "../rate-limit";
import { generateReference, normaliseReference } from "../reference";
import { enquirySchema, fieldErrors, getInvolvedSchema, joinName, parsePublicSignup, patientSchema, subscribeSchema } from "../validation";

describe("normalisePhone", () => {
  it.each([
    ["08031234567", "+2348031234567"],
    ["0803 123 4567", "+2348031234567"],
    ["0803-123-4567", "+2348031234567"],
    ["8031234567", "+2348031234567"],
    ["2348031234567", "+2348031234567"],
    ["+234 803 123 4567", "+2348031234567"],
    ["+23408031234567", "+2348031234567"],
  ])("accepts %s", (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each(["", "12345", "080312345678", "0803123456a", "+1 415 555 0100", "0003 123 4567"])("rejects %s", (input) => {
    expect(normalisePhone(input)).toBeNull();
  });

  it("formats for display", () => {
    expect(displayPhone("+2348031234567")).toBe("0803 123 4567");
  });
});

describe("reference", () => {
  it("generates codes that normalise to themselves", () => {
    for (let i = 0; i < 200; i++) {
      const reference = generateReference();
      expect(reference).toMatch(/^HHB-[2-9A-HJKMNP-Z]{6}$/);
      expect(normaliseReference(reference)).toBe(reference);
    }
  });

  it("accepts what people type at the desk", () => {
    expect(normaliseReference("hhb 4f7kq2")).toBe("HHB-4F7KQ2");
    expect(normaliseReference("4F7KQ2")).toBe("HHB-4F7KQ2");
  });

  it("rejects codes of the wrong shape", () => {
    expect(normaliseReference("HHB-123")).toBeNull();
    expect(normaliseReference("HHB-4F7KQ0")).toBeNull(); // 0 is never used
    expect(normaliseReference("../admin")).toBeNull();
  });
});

const base = {
  fullName: "Ada Obi",
  phone: "0803 123 4567",
  email: "",
  intents: ["blood"],
  bloodGroup: "",
  firstTimeDonor: "",
  age: "",
  sex: "",
  genotype: "",
  teamId: "",
  isHealthProfessional: false,
  profession: "",
  note: "",
  foodDetails: "",
  clothesDetails: "",
  cashAmount: "",
  consent: true,
  futureContact: false,
};

describe("getInvolvedSchema", () => {
  it("accepts a minimal blood pledge and normalises it", () => {
    const result = getInvolvedSchema.parse(base);
    expect(result.phone).toBe("+2348031234567");
    expect(result.email).toBeNull();
    expect(result.bloodGroup).toBeNull();
    expect(result.firstTimeDonor).toBeNull();
    expect(result.cashAmount).toBeNull();
  });

  it("accepts several intents with details", () => {
    const result = getInvolvedSchema.parse({
      ...base,
      email: " Ada@Example.com ",
      intents: ["blood", "volunteer", "cash"],
      bloodGroup: "O+",
      firstTimeDonor: "yes",
      cashAmount: "₦10,000",
    });
    expect(result.email).toBe("ada@example.com");
    expect(result.firstTimeDonor).toBe(true);
    expect(result.cashAmount).toBe(10000);
  });

  it("requires consent, a name, a valid phone and at least one intent", () => {
    const result = getInvolvedSchema.safeParse({ ...base, fullName: " ", phone: "123", intents: [], consent: false });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(fieldErrors(result.error)).sort()).toEqual(["consent", "fullName", "intents", "phone"]);
  });

  it("rejects unknown intents, blood groups and bad amounts", () => {
    expect(getInvolvedSchema.safeParse({ ...base, intents: ["admin"] }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, bloodGroup: "Z+" }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, cashAmount: "-5" }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, cashAmount: "lots" }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
  });
});

describe("enquirySchema", () => {
  const enquiry = { kind: "PARTNER", name: "Bola", organisation: "", phone: "", email: "", supportType: "", message: "We would like to support." };

  it("needs a phone number or an email to reply to", () => {
    expect(enquirySchema.safeParse(enquiry).success).toBe(false);
    expect(enquirySchema.safeParse({ ...enquiry, email: "bola@example.com" }).success).toBe(true);
    expect(enquirySchema.safeParse({ ...enquiry, phone: "08031234567" }).success).toBe(true);
  });

  it("rejects an unknown kind and a too-short message", () => {
    expect(enquirySchema.safeParse({ ...enquiry, email: "b@example.com", kind: "OTHER" }).success).toBe(false);
    expect(enquirySchema.safeParse({ ...enquiry, email: "b@example.com", message: "hi" }).success).toBe(false);
  });
});

describe("subscribeSchema", () => {
  it("accepts a phone number or an email, normalised", () => {
    expect(subscribeSchema.parse({ contact: "0803 123 4567", consent: true }).contact).toBe("+2348031234567");
    expect(subscribeSchema.parse({ contact: "Ada@Example.com", consent: true }).contact).toBe("ada@example.com");
  });

  it("rejects anything else, and needs consent", () => {
    expect(subscribeSchema.safeParse({ contact: "hello", consent: true }).success).toBe(false);
    expect(subscribeSchema.safeParse({ contact: "0803 123 4567", consent: false }).success).toBe(false);
  });
});

describe("isRateLimited", () => {
  it("allows up to the limit inside the window, then blocks, then recovers", () => {
    const key = `test-${Math.random()}`;
    expect(isRateLimited(key, 2, 1000, 0)).toBe(false);
    expect(isRateLimited(key, 2, 1000, 100)).toBe(false);
    expect(isRateLimited(key, 2, 1000, 200)).toBe(true);
    expect(isRateLimited(key, 2, 1000, 1500)).toBe(false);
  });
});

describe("age, sex and genotype", () => {
  it("accepts them, and treats blanks as not given", () => {
    expect(getInvolvedSchema.parse({ ...base, age: " 34 ", sex: "MALE", genotype: "AS" })).toMatchObject({ age: 34, sex: "MALE", genotype: "AS" });
    expect(getInvolvedSchema.parse(base)).toMatchObject({ age: null, sex: null, genotype: null });
  });

  it("refuses values that are not on the lists", () => {
    for (const age of ["0", "121", "12.5", "thirty"]) expect(getInvolvedSchema.safeParse({ ...base, age }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, sex: "OTHER" }).success).toBe(false);
    expect(getInvolvedSchema.safeParse({ ...base, genotype: "XY" }).success).toBe(false);
  });
});

describe("parsePublicSignup", () => {
  const errors = (input: Record<string, unknown>) => {
    const result = parsePublicSignup(input);
    return "errors" in result ? result.errors : {};
  };

  it("asks everyone for their sex, with \"prefer not to say\" as an answer", () => {
    expect(errors({ ...base, intents: ["volunteer"] }).sex).toContain("Please choose an option");
    expect(errors({ ...base, intents: ["volunteer"], sex: "UNDISCLOSED" })).toEqual({});
  });

  it("requires an email from blood donors only", () => {
    expect(errors({ ...base, intents: ["blood"], sex: "FEMALE", email: "" }).email).toContain("donor confirmation");
    expect(errors({ ...base, intents: ["blood"], sex: "FEMALE", email: "ada@example.com" })).toEqual({});
    expect(errors({ ...base, intents: ["food"], sex: "FEMALE", email: "" })).toEqual({});
  });

  it("reports them together with any other mistake", () => {
    expect(Object.keys(errors({ ...base, intents: ["blood"], age: "old" })).sort()).toEqual(["age", "email", "sex"]);
  });
});

describe("patientSchema", () => {
  const valid = {
    firstName: " Ada ",
    middleName: "",
    lastName: "Obi",
    email: "",
    phone: "0803 123 4567",
    address: "",
    sex: "FEMALE",
    ageRange: "25-34",
    services: ["COUNSELLING"],
    consent: true,
    futureContact: false,
  };

  it("accepts a patient with only the required details", () => {
    const parsed = patientSchema.parse(valid);
    expect(parsed).toMatchObject({ firstName: "Ada", middleName: null, lastName: "Obi", email: null, phone: "+2348031234567", address: null });
    expect(patientSchema.parse({ ...valid, address: " 12 Ajose St, Lekki " }).address).toBe("12 Ajose St, Lekki");
    expect(joinName(parsed.firstName, parsed.middleName, parsed.lastName)).toBe("Ada Obi");
    expect(joinName("Ada", "Chioma", "Obi")).toBe("Ada Chioma Obi");
  });

  it("names every missing or invalid field", () => {
    const result = patientSchema.safeParse({ ...valid, firstName: "", lastName: " ", phone: "123", email: "nope", sex: "", ageRange: "30", services: [], consent: false });
    expect(result.success).toBe(false);
    expect(Object.keys(fieldErrors(result.error!)).sort()).toEqual(["ageRange", "consent", "email", "firstName", "lastName", "phone", "services", "sex"]);
  });

  it("refuses services it does not offer", () => {
    expect(patientSchema.safeParse({ ...valid, services: ["DENTAL"] }).success).toBe(false);
  });
});
