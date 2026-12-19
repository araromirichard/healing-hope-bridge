"use client";

import { useEffect, useRef } from "react";

/** The outreach clip behind every hero: trimmed (from 0:15 to 5 s before the end), silent, 960×540, played on a loop. */
export const HERO_VIDEO = { mp4: "/video/hero.mp4", poster: "/video/hero.jpg" };

/**
 * A silent, looping background clip with a light wash over it, so the hero's
 * dark text stays readable and the design reads as before.
 *
 * Kept light so pages don't drag: the clip only starts loading once the page
 * itself has loaded, and streams as it plays. Phones, visitors who ask for
 * less motion and those saving data see the still frame instead. The file is
 * the same on every page, so the browser fetches it once.
 */
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const still =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(max-width: 760px)").matches ||
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (still) return;

    const start = () => {
      el.src = HERO_VIDEO.mp4;
      el.play().catch(() => {});
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  return (
    <div className="hero-video" aria-hidden="true">
      <video ref={video} className="hero-video__media" muted loop playsInline preload="none" poster={HERO_VIDEO.poster} disablePictureInPicture />
      <div className="hero-video__wash" />
    </div>
  );
}
