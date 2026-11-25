"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { PRIVACY_COOKIE } from "@/lib/site";
import { useI18n } from "./I18nProvider";

/**
 * Shown once, on a visitor's first page. The site layout only renders it when
 * the visitor has no "seen" cookie; closing it in any way sets that cookie.
 * It stays out of the way on the policy page itself, so the policy can be read.
 */
export function PrivacyNotice() {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const { m } = useI18n();
  const n = m.privacy.notice;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (pathname === "/privacy") {
      if (el.open) el.close();
      return;
    }
    if (!el.open && !document.cookie.split("; ").some((c) => c.startsWith(`${PRIVACY_COOKIE}=`))) el.showModal();
  }, [pathname]);

  // One year. Runs however the notice is closed: either button, or Escape
  // (which is caught as it is pressed, since "close" only fires a moment later).
  const remember = () => {
    document.cookie = `${PRIVACY_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  };

  return (
    <dialog className="privacy-notice" ref={dialog} onClose={remember} onCancel={remember} aria-labelledby="privacy-notice-title">
      <div className="privacy-notice__head">
        <p className="privacy-notice__eyebrow">{m.privacy.eyebrow}</p>
        <h2 className="privacy-notice__title" id="privacy-notice-title">
          {n.title}
        </h2>
      </div>
      <div className="privacy-notice__body">
        <p>{n.intro}</p>
        <ul className="privacy-notice__list">
          {n.points.map((point) => (
            <li className="privacy-notice__item" key={point}>
              <span className="privacy-notice__tick" aria-hidden="true">
                ✓
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="privacy-notice__actions">
        <Link className="button button--outline" href="/privacy" onClick={() => dialog.current?.close()}>
          {n.read}
        </Link>
        <button className="button button--primary" type="button" onClick={() => dialog.current?.close()} autoFocus>
          {n.accept}
        </button>
      </div>
    </dialog>
  );
}
