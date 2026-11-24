"use client";

import { useRef, useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";

/**
 * The flyer for an outreach: upload an image, or paste a link. Uploading fills
 * in the link; it is saved with the rest of the form.
 */
export function FlyerField({ outreachId, defaultValue }: { outreachId?: string; defaultValue: string }) {
  const [url, setUrl] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.set("kind", "FLYER");
      if (outreachId) body.set("outreachId", outreachId);
      body.set("file", await shrinkImage(file), file.name);
      const response = await fetch("/admin/media/upload", { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setUrl(data.url);
        setMessage({ ok: true, text: "Flyer uploaded. Save the outreach to keep it." });
      } else {
        setMessage({ ok: false, text: data.error ?? "The flyer could not be uploaded." });
      }
    } catch {
      setMessage({ ok: false, text: "The connection dropped. Please try again." });
    }
    setBusy(false);
    if (picker.current) picker.current.value = "";
  }

  return (
    <div className="field flyer-field">
      <label className="field__label" htmlFor="flyerUrl">
        Flyer
      </label>
      <div className="flyer-field__row">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="flyer-field__preview" src={url} alt="Current flyer" />
        ) : (
          <span className="flyer-field__preview flyer-field__preview--empty">No flyer</span>
        )}
        <div className="flyer-field__controls">
          <div className="admin-form admin-form--inline">
            <label className={busy ? "admin-button admin-button--on" : "admin-button admin-button--primary"}>
              <input ref={picker} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} aria-label="Upload a flyer image" />
              {busy ? "Uploading…" : url ? "Replace flyer" : "Upload a flyer"}
            </label>
            {url && (
              <button className="admin-button" type="button" onClick={() => { setUrl(""); setMessage(null); }}>
                Remove
              </button>
            )}
          </div>
          <label className="field__label flyer-field__link-label" htmlFor="flyerUrl">
            Flyer image link
          </label>
          <input className="field__input" id="flyerUrl" name="flyerUrl" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Filled in when you upload, or paste a link (https://…)" />
          <p className={message ? (message.ok ? "field__hint flyer-field__ok" : "field__error") : "field__hint"} role="status">
            {message?.text ?? "JPEG, PNG or WebP. It is resized for the site automatically."}
          </p>
        </div>
      </div>
    </div>
  );
}
