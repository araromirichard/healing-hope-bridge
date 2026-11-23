"use client";

import { useEffect, useState } from "react";
import { useI18n } from "./I18nProvider";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
}

export function Countdown({ startsAt, endsAt, partners }: { startsAt: string; endsAt: string; partners?: string | null }) {
  const { m } = useI18n();
  // Rendered empty on the server and filled in on the client, so the two never disagree.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const values = now === null ? null : parts(start - now);
  const label = now === null || now < start ? m.countdown.begins : now < end ? m.countdown.now : m.countdown.over;

  return (
    <div className="countdown" aria-label={m.countdown.aria}>
      <p className="countdown__label">{label}</p>
      <div className="countdown__grid">
        {m.countdown.units.map((unit, i) => (
          <div className="countdown__unit" key={unit}>
            <span className="countdown__value">{values ? String(values[i]).padStart(2, "0") : "--"}</span>
            <span className="countdown__name">{unit}</span>
          </div>
        ))}
      </div>
      {partners ? (
        <p className="countdown__partner">
          {m.countdown.collab} <strong>{partners}</strong>
        </p>
      ) : (
        <span />
      )}
    </div>
  );
}
