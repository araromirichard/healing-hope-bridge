"use client";

import { useState } from "react";

export function ShareButton({ text, label = "Share this page" }: { text: string; label?: string }) {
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
      {copied ? "Link copied" : label}
    </button>
  );
}
