"use client";

import { useState } from "react";
import { useI18n } from "./I18nProvider";

export function ShareButton({ text, label }: { text: string; label?: string }) {
  const { m } = useI18n();
  const [copied, setCopied] = useState(false);

  async function share() {
    const data = { title: document.title, text, url: location.href };
    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(`${text} ${data.url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // Share sheet dismissed.
    }
  }

  return (
    <button className="button button--outline" type="button" onClick={share}>
      {copied ? m.common.linkCopied : (label ?? m.common.share)}
    </button>
  );
}
