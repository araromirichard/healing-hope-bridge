import type { ProgrammeArea, VolunteerTeam } from "@prisma/client";
import Link from "next/link";
import { formatDate, formatTime } from "@/lib/format";
import { type OutreachWithServices, type TitledText, titledList } from "@/lib/outreach";
import type { Settings } from "@/lib/settings";
import { hasBankDetails } from "@/lib/settings";
import { Icon } from "./Icon";
import { Reveal } from "./Reveal";

/** "What we do": the standing areas of the programme. */
export function AreasGrid({ areas }: { areas: ProgrammeArea[] }) {
  return (
    <div className="services__grid">
      {areas.map((area) => (
        <article className="services__card" key={area.id}>
          <Icon className={`services__icon services__icon--${area.icon}`} name={area.icon} />
          <h3 className="services__heading">{area.name}</h3>
          <p className="services__text">{area.description}</p>
        </article>
      ))}
    </div>
  );
}

/** The specific services offered at one outreach. */
export function ServicesGrid({ outreach }: { outreach: OutreachWithServices }) {
  if (outreach.services.length === 0) return null;
  return (
    <div className="services__grid">
      {outreach.services.map((service) => (
        <article className="services__card" key={service.id}>
          <Icon className={`services__icon services__icon--${service.programmeArea?.icon ?? "plus"}`} name={service.programmeArea?.icon ?? "plus"} />
          <h3 className="services__heading">{service.name}</h3>
          <p className="services__text">{service.description}</p>
          {(service.audience || service.provider) && (
            <p className="services__meta">
              {service.audience && <span>For: {service.audience}</span>}
              {service.provider && <span>With {service.provider}</span>}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export function OutreachFacts({ outreach }: { outreach: OutreachWithServices }) {
  return (
    <dl className="event__list">
      <div className="event__row">
        <dt className="event__term">Date</dt>
        <dd className="event__value">{formatDate(outreach.startsAt)}</dd>
      </div>
      <div className="event__row">
        <dt className="event__term">Time</dt>
        <dd className="event__value">{formatTime(outreach.startsAt)}</dd>
      </div>
      <div className="event__row">
        <dt className="event__term">Venue</dt>
        <dd className="event__value">
          {outreach.venueName}
          <br />
          <span className="event__sub">{outreach.address}</span>
        </dd>
      </div>
      {outreach.partners && (
        <div className="event__row">
          <dt className="event__term">Partner</dt>
          <dd className="event__value">{outreach.partners}</dd>
        </div>
      )}
    </dl>
  );
}

export function OutreachActions({ outreach }: { outreach: OutreachWithServices }) {
  return (
    <div className="event__actions">
      <a className="button button--primary" href={`/outreaches/${outreach.slug}/calendar`}>
        Add to calendar
      </a>
      {outreach.mapUrl && (
        <a className="button button--outline" href={outreach.mapUrl} target="_blank" rel="noopener noreferrer">
          Get directions
        </a>
      )}
    </div>
  );
}

/** Flyer on one side, headline and facts on the other. */
export function OutreachSummary({ outreach, eyebrow, detailLink = false }: { outreach: OutreachWithServices; eyebrow: string; detailLink?: boolean }) {
  const others = outreach.services.slice(1).map((s) => s.name.toLowerCase());
  return (
    <div className={outreach.flyerUrl ? "container event__inner" : "container"}>
      {outreach.flyerUrl && (
        <figure className="event__flyer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={outreach.flyerUrl} alt={`Flyer: ${outreach.title}, ${formatDate(outreach.startsAt)}`} loading="lazy" />
        </figure>
      )}
      <div className="event__details">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="section__title">{outreach.title}</h2>
        {(outreach.headline || outreach.tagline) && (
          <p className="event__lead">
            {outreach.headline && <strong>{outreach.headline}</strong>} {outreach.tagline}
          </p>
        )}
        {others.length > 0 && <p className="event__also">Also on the day: {others.join(", ")}.</p>}
        <OutreachFacts outreach={outreach} />
        <OutreachActions outreach={outreach} />
        {detailLink && (
          <p className="event__more">
            <Link href={`/outreaches/${outreach.slug}`}>Everything about this outreach</Link>
          </p>
        )}
      </div>
    </div>
  );
}

export function Reasons({ items, title = "Someone’s tomorrow may depend on what you give today." }: { items: TitledText[]; title?: string }) {
  if (items.length === 0) return null;
  return (
    <section className="section why">
      <div className="container">
        <p className="eyebrow eyebrow--light">Why it matters</p>
        <h2 className="section__title section__title--light">{title}</h2>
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
export function Steps({ items, eyebrow = "On the day", title = "What to expect, step by step." }: { items: TitledText[]; eyebrow?: string; title?: string }) {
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

export function Prepare({ eligibility, prepare, partners }: { eligibility: string[]; prepare: string[]; partners?: string | null }) {
  if (eligibility.length === 0 && prepare.length === 0) return null;
  return (
    <section className="section prepare">
      <div className="container prepare__inner">
        {eligibility.length > 0 && (
          <div className="prepare__card">
            <p className="eyebrow">Who can give blood?</p>
            <h2 className="prepare__title">You can usually donate if you…</h2>
            <ul className="prepare__list">
              {eligibility.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="prepare__note">
              This is a general guide. The medical team{partners ? ` from ${partners}` : ""} will confirm on the day whether you are able to donate.
            </p>
          </div>
        )}
        {prepare.length > 0 && (
          <div className="prepare__card prepare__card--tint">
            <p className="eyebrow">Before you come</p>
            <h2 className="prepare__title">Get ready to give</h2>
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

export function Faq({ items }: { items: TitledText[] }) {
  if (items.length === 0) return null;
  return (
    <section className="section faq" id="faq">
      <div className="container faq__inner">
        <div>
          <p className="eyebrow">Questions</p>
          <h2 className="section__title">First time? Here is what people ask.</h2>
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

const GIVE_OPTIONS = [
  { intent: "blood", title: "Blood", text: "One donation, about ten minutes, for a patient who is depending on it.", link: "Pledge to donate" },
  { intent: "food", title: "Food items", text: "Rice, beans, garri, noodles, cooking oil, tinned food and other items that keep well.", link: "Pledge food items" },
  { intent: "clothes", title: "Clothes", text: "New or clean, gently used clothing and shoes for adults and children.", link: "Pledge clothes" },
] as const;

export function GiveGrid({ settings, dropOffInfo }: { settings: Settings; dropOffInfo?: string | null }) {
  return (
    <>
      <div className="give__grid">
        {GIVE_OPTIONS.map((option) => (
          <article className="give__card" key={option.intent}>
            <h3 className="give__heading">{option.title}</h3>
            <p className="give__text">{option.text}</p>
            <Link className="give__link" href={`/get-involved?intent=${option.intent}`}>
              {option.link}
            </Link>
          </article>
        ))}
        <article className="give__card">
          <h3 className="give__heading">Cash</h3>
          <p className="give__text">
            Help cover medical supplies and welfare packs.
            {hasBankDetails(settings) ? " Give by bank transfer to the church’s account." : " Account details will be published here."}
          </p>
          <Link className="give__link" href="/give#cash">
            {hasBankDetails(settings) ? "See account details" : "Pledge a gift"}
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

export function Quote() {
  return (
    <section className="quote">
      <div className="container">
        <blockquote className="quote__text">“Greater love hath no man than this, that a man lay down his life for his friends.”</blockquote>
        <p className="quote__source">John 15:13</p>
      </div>
    </section>
  );
}

export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <section className="page-hero">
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
