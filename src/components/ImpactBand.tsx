import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { getImpactTotals } from "@/lib/outreach";

/**
 * The programme's figures at a glance, for the home page: the same band as the
 * Impact page, with its top figures and a link to the rest. Hidden until an
 * outreach has results.
 */
export async function ImpactBand({ limit = 6 }: { limit?: number }) {
  const { locale, m } = await getI18n();
  const i = m.impact;
  const { withResults, totals } = await getImpactTotals(locale);
  if (totals.length === 0) return null;

  return (
    <section className="section impact impact--band" id="impact">
      <div className="container">
        <p className="eyebrow eyebrow--light">{i.soFar}</p>
        <h2 className="section__title section__title--light">{withResults.length === 1 ? i.acrossOne : fill(i.acrossMany, { count: withResults.length })}</h2>
        <div className="impact__grid">
          {totals.slice(0, limit).map(([label, value]) => (
            <div className="impact__stat" key={label}>
              <span className="impact__value">{formatNumber(value, locale)}</span>
              <span className="impact__label">{label}</span>
            </div>
          ))}
        </div>
        <p className="impact__more">
          <Link className="button button--ghost" href="/impact">
            {i.seeAll}
          </Link>
        </p>
      </div>
    </section>
  );
}
