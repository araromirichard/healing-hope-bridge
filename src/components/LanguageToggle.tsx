"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { setLocale } from "@/app/locale-action";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n/fill";
import { useI18n } from "./I18nProvider";

/** Where the reader is: which section is at the top of the screen, and how far through it. */
function readingPosition() {
  const sections = [...document.querySelectorAll<HTMLElement>("main section")];
  let index = -1;
  for (const [i, section] of sections.entries()) if (section.getBoundingClientRect().top <= 120) index = i;
  if (index === -1) return null;
  const rect = sections[index].getBoundingClientRect();
  return { index, progress: Math.min(1, Math.max(0, (120 - rect.top) / Math.max(1, rect.height))) };
}

function restoreReadingPosition(position: ReturnType<typeof readingPosition>) {
  if (!position) return;
  const section = document.querySelectorAll<HTMLElement>("main section")[position.index];
  if (!section) return;
  const rect = section.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + rect.top + position.progress * rect.height - 120, behavior: "instant" });
}

/**
 * Globe icon with an EN | FR switch. It sits in the navigation: in the bar on
 * desktop, inside the menu on phone and tablet. The choice is kept in a cookie.
 *
 * Switching is made gentle in three ways: the pill slides at once, the page
 * dims a little while the words change (it never goes blank), and the
 * section being read stays where it was even though French runs longer
 * than English.
 */
export function LanguageToggle() {
  const { locale, m } = useI18n();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [selected, setSelected] = useState<Locale>(locale);
  const position = useRef<ReturnType<typeof readingPosition>>(null);
  const failsafe = useRef<number | undefined>(undefined);

  // The new language has arrived: hold the reader's place, then fade back in.
  useEffect(() => {
    setSelected(locale);
    if (!("langSwitching" in document.documentElement.dataset)) return;
    restoreReadingPosition(position.current);
    requestAnimationFrame(() => delete document.documentElement.dataset.langSwitching);
    clearTimeout(failsafe.current);
  }, [locale]);

  function choose(code: Locale) {
    if (code === selected) return;
    setSelected(code); // the pill slides straight away
    position.current = readingPosition();
    document.documentElement.dataset.langSwitching = "";
    // Never leave the page dimmed if the request fails.
    clearTimeout(failsafe.current);
    failsafe.current = window.setTimeout(() => delete document.documentElement.dataset.langSwitching, 4000);

    // The request starts at once; the old text stays on screen until the new text is ready.
    startTransition(async () => {
      await setLocale(code);
      router.refresh();
    });
  }

  return (
    <div className="lang-toggle" role="group" aria-label={m.nav.language}>
      <svg className="lang-toggle__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
      <span className="lang-toggle__label">{m.nav.language}</span>
      <span className={`lang-toggle__options lang-toggle__options--${selected}`}>
        <span className="lang-toggle__thumb" aria-hidden="true" />
        {LOCALES.map((code) => (
          <button
            key={code}
            type="button"
            className={code === selected ? "lang-toggle__option lang-toggle__option--current" : "lang-toggle__option"}
            aria-pressed={code === selected}
            lang={code}
            title={LOCALE_NAMES[code]}
            onClick={() => choose(code)}
          >
            {code.toUpperCase()}
            <span className="visually-hidden"> {LOCALE_NAMES[code]}</span>
          </button>
        ))}
      </span>
    </div>
  );
}
