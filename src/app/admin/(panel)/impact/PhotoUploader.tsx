"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Result = { name: string; ok: boolean; message?: string };

/**
 * Shrinks a photo in the browser before sending it. A phone photo is often
 * 5 MB or more; this brings it to a few hundred KB, which matters on mobile
 * data. If the browser cannot do it, the original is sent as it is.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function PhotoUploader({ outreachId }: { outreachId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<Result[]>([]);

  async function upload(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    setResults([]);
    setProgress({ done: 0, total: files.length });
    const outcome: Result[] = [];

    // One at a time: steadier on a weak connection, and each failure is reported by name.
    for (const [i, file] of files.entries()) {
      try {
        const body = new FormData();
        body.set("outreachId", outreachId);
        body.set("photo", await shrink(file), file.name);
        const response = await fetch("/admin/impact/upload", { method: "POST", body });
        const data = await response.json().catch(() => ({}));
        outcome.push(response.ok ? { name: file.name, ok: true } : { name: file.name, ok: false, message: data.error ?? "Could not be added." });
      } catch {
        outcome.push({ name: file.name, ok: false, message: "The connection dropped. Try this one again." });
      }
      setProgress({ done: i + 1, total: files.length });
    }

    setResults(outcome);
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const failed = results.filter((r) => !r.ok);
  const added = results.length - failed.length;

  return (
    <div className="uploader">
      <label className={busy ? "uploader__drop uploader__drop--busy" : "uploader__drop"}>
        <input
          ref={input}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={busy}
          onChange={(event) => upload([...(event.target.files ?? [])])}
        />
        <span className="uploader__title">{busy ? `Adding photo ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…` : "Choose photos"}</span>
        <span className="uploader__hint">{busy ? "Keep this page open until it finishes." : "From your phone or computer. You can pick several at once. JPEG, PNG or WebP."}</span>
        {busy && (
          <span className="uploader__bar">
            <span className="uploader__bar-fill" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
          </span>
        )}
      </label>

      <div role="status" aria-live="polite">
        {added > 0 && <p className="notice notice--success">{added === 1 ? "1 photo added." : `${added} photos added.`}</p>}
        {failed.length > 0 && (
          <div className="notice">
            <p>{failed.length === 1 ? "1 photo was not added:" : `${failed.length} photos were not added:`}</p>
            <ul className="uploader__errors">
              {failed.map((r) => (
                <li key={r.name}>
                  <strong>{r.name}</strong>: {r.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
