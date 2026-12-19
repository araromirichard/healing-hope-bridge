"use client";

import { useFormStatus } from "react-dom";

/**
 * A submit button for bulk sends. Locks as soon as it is pressed, so a
 * double-click cannot send everything twice, and says it is sending.
 */
export function SendButton({ children, className = "admin-button", name, value, disabled }: { children: React.ReactNode; className?: string; name?: string; value?: string; disabled?: boolean }) {
  const { pending, data } = useFormStatus();
  // With two buttons in one form, only the one pressed says "Sending…".
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button className={className} type="submit" name={name} value={value} disabled={disabled || pending} aria-busy={mine || undefined}>
      {mine ? "Sending…" : children}
    </button>
  );
}
