import { randomInt } from "node:crypto";

// No 0/O, 1/I/L: the code is read aloud and typed at the registration desk.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** A short code for one person, e.g. HHB-4F7KQ2. */
export function generateReference(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `HHB-${code}`;
}

/** Accepts what people type at the desk: "hhb 4f7kq2", "4F7KQ2". */
export function normaliseReference(input: string): string | null {
  const code = input.toUpperCase().replace(/^HHB/, "").replace(/[^A-Z0-9]/g, "");
  return code.length === 6 && [...code].every((c) => ALPHABET.includes(c)) ? `HHB-${code}` : null;
}
