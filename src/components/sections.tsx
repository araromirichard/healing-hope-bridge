import type { ProgrammeArea, VolunteerTeam } from "@prisma/client";
import { HeroVideo } from "./HeroVideo";
import Link from "next/link";
import { formatDate, formatTime } from "@/lib/format";
import type { Messages } from "@/lib/i18n/en";
import { type Locale, fill } from "@/lib/i18n/fill";
import { type OutreachWithServices, type TitledText, titledList, isOver } from "@/lib/outreach";
import type { Settings } from "@/lib/settings";
import { hasBankDetails } from "@/lib/settings";
import { Icon } from "./Icon";
import { Reveal } from "./Reveal";

/** Every section takes the visitor's messages and locale from the page. */
type I18n = { m: Messages; locale: Locale };

/** "What we do": the standing areas of the programme. */
export function AreasGrid({ areas, photos }: { areas: ProgrammeArea[]; photos?: Map<string, { url: string; caption: string | null }> }) {
  return (
    <div className="services__grid">
      {areas.map((area) => (
        <article className={photos?.has(area.slug) ? "services__card services__card--photo" : "services__card"} key={area.id}>
          {photos?.has(area.slug) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="services__photo" src={photos.get(area.slug)!.url} alt={photos.get(area.slug)!.caption ?? area.name} loading="lazy" />
          )}
          <Icon className={`services__icon services__icon--${area.icon}`} name={area.icon} />
          <h3 className="services__heading">{area.name}</h3>
          <p className="services__text">{area.description}</p>
        </article>
      ))}
    </div>
  );
}

/** The specific services offered at one outreach. */
export function ServicesGrid({ outreach, m }: { outreach: OutreachWithServices; m: Messages }) {
  if (outreach.services.length === 0) return null;
  return (
    <div className="services__grid">
      {outreach.services.map((service) => {
        const icon = service.programmeArea?.icon ?? "plus";
        return (
          <article className="services__card" key={service.id}>
            <Icon className={`services__icon services__icon--${icon}`} name={icon} />
            <h3 className="services__heading">{service.name}</h3>
            <p className="services__text">{service.description}</p>
            {(service.audience || service.provider) && (
              <p className="services__meta">
                {service.audience && <span>{fill(m.common.forWho, { who: service.audience })}</span>}
                {service.provider && <span>{fill(m.common.withWho, { who: service.provider })}</span>}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function OutreachFacts({ outreach, m, locale }: { outreach: OutreachWithServices } & I18n) {
  return (
    <dl className="event__list">
      <div className="event__row">
        <dt className="event__term">{isOver(outreach) ? m.common.heldOn : m.common.date}</dt>
        <dd className="event__value">{formatDate(outreach.startsAt, locale)}</dd>
      </div>
      <div className="event__row">
        <dt className="event__term">{m.common.time}</dt>
        <dd className="event__value">{formatTime(outreach.startsAt, locale)}</dd>
      </div>
      <div className="event__row">
        <dt className="event__term">{m.common.venue}</dt>
        <dd className="event__value">
          {outreach.venueName}
          <br />
          <span className="event__sub">{outreach.address}</span>
        </dd>
      </div>
      {outreach.partners && (
        <div className="event__row">
          <dt className="event__term">{m.common.partner}</dt>
          <dd className="event__value">{outreach.partners}</dd>
        </div>
      )}
    </dl>
  );
}

export function OutreachActions({ outreach, m }: { outreach: OutreachWithServices; m: Messages }) {
  return (
    <div className="event__actions">
      <a className="button button--primary" href={`/outreaches/${outreach.slug}/calendar`}>
        {m.common.addToCalendar}
      </a>
      {outreach.mapUrl && (
        <a className="button button--outline" href={outreach.mapUrl} target="_blank" rel="noopener noreferrer">
          {m.common.directions}
        </a>
      )}
    </div>
  );
}

/**
 * Flyer on one side, headline and facts on the other. On the outreach's own
 * page the title is the page heading, so pass `heading="h1"` there.
 */
export function OutreachSummary({
  outreach,
  eyebrow,
  detailLink = false,
  heading: Heading = "h2",
  m,
  locale,
}: { outreach: OutreachWithServices; eyebrow: string; detailLink?: boolean; heading?: "h1" | "h2" } & I18n) {
  const others = outreach.services.slice(1).map((s) => s.name.toLowerCase());
  return (
    <div className={outreach.flyerUrl ? "container event__inner" : "container"}>
      {outreach.flyerUrl && (
        <figure className="event__flyer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={outreach.flyerUrl} alt={fill(m.common.flyerAlt, { title: outreach.title, date: formatDate(outreach.startsAt, locale) })} loading="lazy" />
        </figure>
      )}
      <div className="event__details">
        <p className="eyebrow">{eyebrow}</p>
        <Heading className="section__title">{outreach.title}</Heading>
        {(outreach.headline || outreach.tagline) && (
          <p className="event__lead">
            {outreach.headline && <strong>{outreach.headline}</strong>} {outreach.tagline}
          </p>
        )}
        {others.length > 0 && <p className="event__also">{fill(m.common.alsoOnDay, { list: others.join(", ") })}</p>}
        <OutreachFacts outreach={outreach} m={m} locale={locale} />
        {/* Calendar and directions only help before the day. */}
        {isOver(outreach) ? (
          detailLink && (
            <div className="event__actions">
              <Link className="button button--primary" href={`/outreaches/${outreach.slug}`}>
                {m.common.seeHowItWent}
              </Link>
            </div>
          )
        ) : (
          <>
            <OutreachActions outreach={outreach} m={m} />
            {detailLink && (
              <p className="event__more">
                <Link href={`/outreaches/${outreach.slug}`}>{m.common.everything}</Link>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function Reasons({ items, m }: { items: TitledText[]; m: Messages }) {
  if (items.length === 0) return null;
  return (
    <section className="section why">
      <div className="container">
        <p className="eyebrow eyebrow--light">{m.sections.whyEyebrow}</p>
        <h2 className="section__title section__title--light">{m.sections.whyTitle}</h2>
        <div className="why__grid">
          {items.map((item, i) => (
            <article className="why__card" key={item.title}>
              <span className="why__number">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="why__heading">{item.title}</h3>
              <p className="why__text">{item.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/** A numbered journey: a marker for each step, joined by a line. */
export function Steps({ items, eyebrow, title }: { items: TitledText[]; eyebrow: string; title: string }) {
  if (items.length === 0) return null;
  return (
    <Reveal className="section steps">
      <div className="container">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="section__title">{title}</h2>
        <ol className="steps__list">
          {items.map((item, i) => (
            <li className="steps__item" key={item.title}>
              <span className="steps__marker" aria-hidden="true">
                <span className="steps__number">{i + 1}</span>
              </span>
              <div className="steps__body">
                <h3 className="steps__heading">{item.title}</h3>
                <p className="steps__text">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  );
}

export function Prepare({ eligibility, prepare, partners, m }: { eligibility: string[]; prepare: string[]; partners?: string | null; m: Messages }) {
  if (eligibility.length === 0 && prepare.length === 0) return null;
  return (
    <section className="section prepare">
      <div className="container prepare__inner">
        {eligibility.length > 0 && (
          <div className="prepare__card">
            <p className="eyebrow">{m.sections.whoEyebrow}</p>
            <h2 className="prepare__title">{m.sections.whoTitle}</h2>
            <ul className="prepare__list">
              {eligibility.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="prepare__note">{partners ? fill(m.sections.whoNoteFrom, { partners }) : m.sections.whoNote}</p>
          </div>
        )}
        {prepare.length > 0 && (
          <div className="prepare__card prepare__card--tint">
            <p className="eyebrow">{m.sections.beforeEyebrow}</p>
            <h2 className="prepare__title">{m.sections.beforeTitle}</h2>
            <ul className="prepare__list">
              {prepare.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export function Faq({ items, m }: { items: TitledText[]; m: Messages }) {
  if (items.length === 0) return null;
  return (
    <section className="section faq" id="faq">
      <div className="container faq__inner">
        <div>
          <p className="eyebrow">{m.sections.faqEyebrow}</p>
          <h2 className="section__title">{m.sections.faqTitle}</h2>
        </div>
        <div className="faq__list">
          {items.map((item) => (
            <details className="faq__item" key={item.title}>
              <summary className="faq__question">{item.title}</summary>
              <p className="faq__answer">{item.text}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function GiveGrid({ settings, dropOffInfo, m }: { settings: Settings; dropOffInfo?: string | null; m: Messages }) {
  const hasBank = hasBankDetails(settings);
  return (
    <>
      <div className="give__grid">
        {m.give.options.map((option) => (
          <article className="give__card" key={option.intent}>
            <h3 className="give__heading">{option.title}</h3>
            <p className="give__text">{option.text}</p>
            <Link className="give__link" href={`/get-involved?intent=${option.intent}`}>
              {option.link}
            </Link>
          </article>
        ))}
        <article className="give__card">
          <h3 className="give__heading">{m.give.cashTitle}</h3>
          <p className="give__text">
            {m.give.cashText} {hasBank ? m.give.cashByTransfer : m.give.cashSoon}
          </p>
          <Link className="give__link" href="/give#cash">
            {hasBank ? m.give.cashSee : m.give.cashPledge}
          </Link>
        </article>
      </div>
      {dropOffInfo && <p className="give__note">{dropOffInfo}</p>}
    </>
  );
}

export function TeamsList({ teams }: { teams: VolunteerTeam[] }) {
  return (
    <ul className="volunteer__teams">
      {teams.map((team) => (
        <li className="volunteer__team" key={team.id}>
          <span className="volunteer__team-name">{team.name}</span>
          {team.description}
        </li>
      ))}
    </ul>
  );
}

export function Quote({ m }: { m: Messages }) {
  return (
    <section className="quote">
      <div className="container">
        <blockquote className="quote__text">{m.sections.quote}</blockquote>
        <p className="quote__source">{m.sections.quoteSource}</p>
      </div>
    </section>
  );
}

export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <section className="page-hero">
      <HeroVideo />
      <div className="container">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-hero__title">{title}</h1>
        {lead && <p className="page-hero__lead">{lead}</p>}
        {children && <div className="page-hero__actions">{children}</div>}
      </div>
    </section>
  );
}

export { titledList };
