"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * A form in a window over the page. The page's address decides whether it is
 * open: it is shown as soon as it is rendered, and closing it, in any way, goes
 * to `closeHref`, the same page without it.
 */
export function Modal({ title, closeHref, children }: { title: string; closeHref: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    // Start at the title, so a phone does not open its keyboard over the form.
    heading.current?.focus();
  }, []);

  return (
    <dialog className="admin-modal" ref={dialog} aria-labelledby="admin-modal-title" onClose={() => router.push(closeHref, { scroll: false })}>
      <div className="admin-modal__head">
        <h2 className="admin-modal__title" id="admin-modal-title" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <button className="admin-modal__close" type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </button>
      </div>
      <div className="admin-modal__body">{children}</div>
    </dialog>
  );
}

/** Closes the window it is in without saving. */
export function CancelButton() {
  return (
    <button className="admin-button" type="button" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
      Cancel
    </button>
  );
}
