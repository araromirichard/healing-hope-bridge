"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/locale-action";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n/fill";
import { useI18n } from "./I18nProvider";

/**
 * Globe icon with an EN | FR switch. It sits in the navigation: in the bar on
 * desktop, inside the menu on phone and tablet. The choice is kept in a cookie,
 * so it holds across pages and visits.
 */
export function LanguageToggle() {
  const { locale, m } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="lang-toggle" role="group" aria-label={m.nav.language}>
      <svg className="lang-toggle__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
      <span className="lang-toggle__label">{m.nav.language}</span>
      <span className="lang-toggle__options">
        {LOCALES.map((code) => (
          <button
            key={code}
            type="button"
            className={code === locale ? "lang-toggle__option lang-toggle__option--current" : "lang-toggle__option"}
            aria-pressed={code === locale}
            lang={code}
            title={LOCALE_NAMES[code]}
            disabled={pending}
            onClick={() => {
              if (code === locale) return;
              startTransition(async () => {
                await setLocale(code);
                router.refresh();
              });
            }}
          >
            {code.toUpperCase()}
            <span className="visually-hidden"> {LOCALE_NAMES[code]}</span>
          </button>
        ))}
      </span>
    </div>
  );
}
