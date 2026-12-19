/**
 * Normalises a Nigerian phone number to +234XXXXXXXXXX.
 * Accepts 0803 123 4567, 803 123 4567, 234 803 123 4567 and +234 803 123 4567.
 * Returns null when the number is not a valid Nigerian number.
 */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(digits)) return null;

  let national = digits.replace(/^\+/, "");
  if (national.startsWith("234")) national = national.slice(3);
  national = national.replace(/^0/, "");

  // Ten digits; mobile numbers start 7, 8 or 9, landlines with an area code.
  if (!/^[1-9]\d{9}$/.test(national)) return null;
  return `+234${national}`;
}

/** +2348031234567 → 0803 123 4567, for display. Empty for someone with no phone on record. */
export function displayPhone(phone: string | null): string {
  if (!phone) return "";
  const match = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return match ? `0${match[1]} ${match[2]} ${match[3]}` : phone;
}
