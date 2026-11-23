"use client";

import { useState } from "react";
import { useI18n } from "./I18nProvider";

export function CopyButton({ value }: { value: string }) {
  const { m } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-button"
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard unavailable: the number is still on screen to copy by hand.
        }
      }}
    >
      {copied ? m.common.copied : m.common.copy}
    </button>
  );
}
