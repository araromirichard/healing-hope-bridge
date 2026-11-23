import { cookies } from "next/headers";
import { cache } from "react";
import { en, type Messages } from "./en";
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale, isLocale } from "./fill";
import { fr, frErrors } from "./fr";

const MESSAGES: Record<Locale, Messages> = { en, fr };

/** The visitor's chosen language. English unless they have switched. */
export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

export const messagesFor = (locale: Locale) => MESSAGES[locale];

/** Locale and messages together, for server components. */
export async function getI18n() {
  const locale = await getLocale();
  return { locale, m: MESSAGES[locale] };
}

/** Validation messages are written in English; this gives the visitor's language. */
export function translateError(locale: Locale, message: string) {
  if (locale !== "fr") return message;
  const tooLong = /^Please keep this under (\d+) characters\.$/.exec(message);
  if (tooLong) return `Veuillez ne pas dépasser ${tooLong[1]} caractères.`;
  return frErrors[message] ?? message;
}
