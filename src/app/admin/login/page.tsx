import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { getAdmin } from "@/lib/auth";
import { formatDate, formatTime, shortArea } from "@/lib/format";
import { getNextOutreach } from "@/lib/outreach";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Team sign in", robots: { index: false } };

// Where the hangers of the main arch meet it: [x, y] along the curve.
const HANGERS = [
  [228, 119], [256, 98], [284, 87], [300, 85], [316, 87], [344, 98], [372, 119],
];

/** A line-drawn bridge: three arches over water, the middle one hung with cables. */
function Bridge() {
  return (
    <svg className="admin-login__bridge" viewBox="0 0 600 230" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
        <path className="admin-login__bridge-arch" d="M20 150 Q110 50 200 150" />
        <path className="admin-login__bridge-arch" d="M200 150 Q300 20 400 150" />
        <path className="admin-login__bridge-arch" d="M400 150 Q490 50 580 150" />
        <path className="admin-login__bridge-deck" d="M0 150 H600" strokeWidth="3" />
        {HANGERS.map(([x, y]) => (
          <path className="admin-login__bridge-hanger" key={x} d={`M${x} ${y} V150`} strokeWidth="1.5" />
        ))}
        <path d="M20 150 V190 M200 150 V198 M400 150 V198 M580 150 V190" strokeWidth="3" />
        <path className="admin-login__bridge-water" d="M10 208 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" strokeWidth="1.5" />
        <path className="admin-login__bridge-water" d="M40 222 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const next = await getNextOutreach();

  return (
    <main className="admin-login">
      <section className="admin-login__art" aria-label="Healing & Hope Bridge">
        <div className="admin-login__logos">
          <span className="admin-login__badge">
            <Image src="/church-logo.png" alt="Church of God Mission Int'l, Living Springs" width={128} height={128} priority />
          </span>
          <Image className="admin-login__masthead" src="/hhb-logo.png" alt="Healing & Hope Bridge" width={262} height={112} priority />
        </div>

        <div className="admin-login__message">
          <p className="admin-login__kicker">Team dashboard</p>
          <p className="admin-login__headline">
            A bridge to <span>healing &amp; hope.</span>
          </p>
          <p className="admin-login__verse">“Greater love hath no man than this, that a man lay down his life for his friends.” John 15:13</p>
        </div>

        {next && (
          <p className="admin-login__next">
            <span className="admin-login__next-label">Next outreach</span>
            <span className="admin-login__next-title">{next.title}</span>
            <span>
              {formatDate(next.startsAt)} · {formatTime(next.startsAt)} · {shortArea(next.address)}
            </span>
          </p>
        )}

        <Bridge />
      </section>

      <section className="admin-login__panel">
        <div className="admin-login__card">
          <div className="admin-login__brand">
            <Brand />
          </div>
          <h1 className="admin-login__title">Welcome back</h1>
          <p className="admin-login__lead">Sign in to see who is coming, run the day, and keep the site up to date.</p>
          <LoginForm />
          <p className="admin-login__foot">
            Not on the team? <Link href="/">Go to the public site</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
