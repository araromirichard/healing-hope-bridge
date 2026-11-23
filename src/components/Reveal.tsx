"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A section whose contents animate in when it is scrolled to (see the
 * [data-reveal] rules in the stylesheet).
 *
 * It is only ever hidden when it starts below the screen, so nothing flashes.
 * The reveal is driven by plain scroll position rather than an observer, and
 * a timer shows the section regardless after a few seconds, so content can
 * never be left hidden.
 */
export function Reveal({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "pending" | "shown">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const inView = () => el.getBoundingClientRect().top < window.innerHeight * 0.82;
    if (inView()) return; // already on screen: leave it alone

    setState("pending");
    let frame = 0;
    const show = () => {
      setState("shown");
      stop();
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => inView() && show());
    };
    const failsafe = window.setTimeout(show, 6000);
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(failsafe);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return stop;
  }, []);

  return (
    <section ref={ref} className={className} data-reveal={state === "idle" ? undefined : state}>
      {children}
    </section>
  );
}
