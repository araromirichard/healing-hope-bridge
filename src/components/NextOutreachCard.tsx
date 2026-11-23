import Link from "next/link";
import { formatDateShort, formatTime, shortArea } from "@/lib/format";
import type { Locale } from "@/lib/i18n/fill";

type Props = {
  outreach: { slug: string; title: string; startsAt: Date; address: string };
  label: string;
  linkText: string;
  /** The words around the blood drop. */
  seal: string;
  locale: Locale;
};

/** Hero card featuring one outreach, with the campaign's blood-drop mark. */
export function NextOutreachCard({ outreach, label, linkText, seal, locale }: Props) {
  return (
    <Link className="hero__next" href={`/outreaches/${outreach.slug}`}>
      <div className="hero__next-art" aria-hidden="true">
        <svg className="hero__seal" viewBox="0 0 300 300">
          <defs>
            <path id="seal-path" d="M150 150m-124 0a124 124 0 1 1 248 0a124 124 0 1 1-248 0" />
          </defs>
          <text>
            <textPath href="#seal-path" startOffset="0" textLength="770" lengthAdjust="spacing">
              {seal}
            </textPath>
          </text>
        </svg>
        <svg className="hero__drop" viewBox="0 0 200 280">
          <defs>
            <radialGradient id="drop-fill" cx="38%" cy="62%" r="75%">
              <stop offset="0" stopColor="#ff4b3e" />
              <stop offset=".45" stopColor="#d3141f" />
              <stop offset="1" stopColor="#7d0710" />
            </radialGradient>
            <linearGradient id="drop-shine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M100 8C100 8 22 118 22 178a78 78 0 0 0 156 0C178 118 100 8 100 8Z" fill="url(#drop-fill)" />
          <path d="M62 150c-10 22-10 46 6 64" fill="none" stroke="url(#drop-shine)" strokeWidth="12" strokeLinecap="round" />
        </svg>
      </div>
      <div className="hero__next-body">
        <span className="hero__next-label">{label}</span>
        <span className="hero__next-title">{outreach.title}</span>
        <span className="hero__next-meta">
          {formatDateShort(outreach.startsAt, locale)} · {formatTime(outreach.startsAt, locale)}
          <br />
          {shortArea(outreach.address)}
        </span>
        <span className="hero__next-link">{linkText}</span>
      </div>
    </Link>
  );
}
