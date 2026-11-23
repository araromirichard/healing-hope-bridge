import Link from "next/link";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { getSettings } from "@/lib/settings";
import { CHURCH_NAME } from "@/lib/site";
import { Brand } from "./Brand";

export async function SiteFooter() {
  const [s, { m }] = await Promise.all([getSettings(), getI18n()]);
  const socials = [
    ["Facebook", s.facebookUrl],
    ["Instagram", s.instagramUrl],
    ["YouTube", s.youtubeUrl],
    ["X", s.xUrl],
  ] as const;

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Brand footer href={null} />
          <p className="site-footer__text">{fill(m.footer.outreachOf, { church: CHURCH_NAME })}</p>
        </div>
        <div>
          <h2 className="site-footer__heading">{m.footer.findUs}</h2>
          <p className="site-footer__text">
            Check-point B/Stop, Lekki-Epe Expressway,
            <br />
            Ogidan, Sangotedo, Lagos
          </p>
          {(s.contactPhone || s.contactEmail) && (
            <p className="site-footer__text site-footer__text--gap">
              {s.contactPhone && <a href={`tel:${s.contactPhone.replace(/\s/g, "")}`}>{s.contactPhone}</a>}
              {s.contactPhone && s.contactEmail && <br />}
              {s.contactEmail && <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a>}
            </p>
          )}
        </div>
        <div>
          <h2 className="site-footer__heading">{m.footer.follow}</h2>
          <p className="site-footer__text">
            {socials.map(([name, url], i) => (
              <span key={name}>
                {i > 0 && " · "}
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {name}
                  </a>
                ) : (
                  name
                )}
              </span>
            ))}
            {s.socialHandle && (
              <>
                <br />
                <strong>{s.socialHandle}</strong>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="container site-footer__bottom">
        <p>
          © {new Date().getFullYear()} Healing &amp; Hope Bridge · {CHURCH_NAME}
        </p>
        <p className="site-footer__links">
          <Link href="/contact">{m.footer.contact}</Link>
          <Link href="/partner">{m.footer.partner}</Link>
          <Link href="/stay-in-touch">{m.footer.stay}</Link>
          <Link href="/privacy">{m.footer.privacy}</Link>
        </p>
      </div>
    </footer>
  );
}
