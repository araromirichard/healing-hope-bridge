import type { Outreach } from "@prisma/client";
import { saveOutreach } from "@/app/admin/(panel)/outreaches/actions";
import { formatTitled } from "@/lib/lines";
import { FlyerField } from "./FlyerField";
import { type FrenchField, FrenchFields } from "./FrenchFields";
import { titledList } from "@/lib/outreach";
import { TIME_ZONE } from "@/lib/site";

const lagos = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, ...options }).format(d);
const dateValue = (d?: Date) => (d ? lagos(d, {}) : "");
const timeValue = (d?: Date) => (d ? lagos(d, { hour: "2-digit", minute: "2-digit", hour12: false }).replace(/^24/, "00") : "");

const FRENCH: FrenchField[] = [
  { name: "title", label: "Title", kind: "text" },
  { name: "headline", label: "Headline", kind: "text" },
  { name: "tagline", label: "Tagline", kind: "text" },
  { name: "description", label: "Short description", kind: "long" },
  { name: "dropOffInfo", label: "Where and when to bring food and clothes", kind: "text" },
  { name: "reasons", label: "Why it matters (Title | Text per line)", kind: "titled" },
  { name: "steps", label: "What to expect on the day (Title | Text per line)", kind: "titled" },
  { name: "eligibility", label: "Who can give blood (one per line)", kind: "lines" },
  { name: "prepare", label: "Before you come (one per line)", kind: "lines" },
  { name: "faq", label: "Questions and answers (Question | Answer per line)", kind: "titled" },
];

function Field({ name, label, hint, half, children }: { name: string; label: string; hint?: string; half?: boolean; children: React.ReactNode }) {
  return (
    <div className={half ? "field field--half" : "field"}>
      <label className="field__label" htmlFor={name}>
        {label}
      </label>
      {children}
      {hint && <p className="field__hint">{hint}</p>}
    </div>
  );
}

export function OutreachForm({ outreach }: { outreach?: Outreach }) {
  const o = outreach;
  return (
    <form className="admin-form" action={saveOutreach}>
      {o && <input type="hidden" name="id" value={o.id} />}

      <Field name="title" label="Title" half>
        <input className="field__input" id="title" name="title" defaultValue={o?.title} required />
      </Field>
      <Field name="slug" label="Web address" hint="Letters, numbers and dashes. Leave empty to build it from the title." half>
        <input className="field__input" id="slug" name="slug" defaultValue={o?.slug} placeholder="blood-donation-drive-december-2026" />
      </Field>
      <Field name="headline" label="Headline" hint="The big line on the flyer, for example “Every drop saves a life!”" half>
        <input className="field__input" id="headline" name="headline" defaultValue={o?.headline ?? ""} />
      </Field>
      <Field name="tagline" label="Tagline" half>
        <input className="field__input" id="tagline" name="tagline" defaultValue={o?.tagline ?? ""} />
      </Field>
      <Field name="description" label="Short description">
        <textarea className="field__input" id="description" name="description" rows={3} defaultValue={o?.description} required />
      </Field>

      <Field name="date" label="Date" half>
        <input className="field__input" id="date" name="date" type="date" defaultValue={dateValue(o?.startsAt)} required />
      </Field>
      <Field name="status" label="Status" hint="Drafts are never shown on the public site." half>
        <select className="field__input" id="status" name="status" defaultValue={o?.status ?? "DRAFT"}>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </Field>
      <Field name="startTime" label="Start time (Lagos)" half>
        <input className="field__input" id="startTime" name="startTime" type="time" defaultValue={timeValue(o?.startsAt)} required />
      </Field>
      <Field name="endTime" label="End time (Lagos)" half>
        <input className="field__input" id="endTime" name="endTime" type="time" defaultValue={timeValue(o?.endsAt)} required />
      </Field>

      <Field name="targetVisitors" label="Target visitors" hint="How many visitors you hope to register. Only the team sees this." half>
        <input className="field__input" id="targetVisitors" name="targetVisitors" inputMode="numeric" defaultValue={o?.targetVisitors ?? ""} autoComplete="off" />
      </Field>
      <Field name="targetDonors" label="Target blood donors (minimum)" hint="Leave empty if there is no blood drive. Only the team sees this." half>
        <input className="field__input" id="targetDonors" name="targetDonors" inputMode="numeric" defaultValue={o?.targetDonors ?? ""} autoComplete="off" />
      </Field>

      <Field name="venueName" label="Venue" half>
        <input className="field__input" id="venueName" name="venueName" defaultValue={o?.venueName ?? "Church of God Mission Int’l, Living Springs"} required />
      </Field>
      <Field name="partners" label="Partner(s)" half>
        <input className="field__input" id="partners" name="partners" defaultValue={o?.partners ?? ""} />
      </Field>
      <Field name="address" label="Address">
        <input className="field__input" id="address" name="address" defaultValue={o?.address ?? "Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos"} required />
      </Field>
      <Field name="mapUrl" label="Map link">
        <input className="field__input" id="mapUrl" name="mapUrl" type="url" defaultValue={o?.mapUrl ?? ""} />
      </Field>
      <FlyerField outreachId={o?.id} defaultValue={o?.flyerUrl ?? ""} />
      <Field name="dropOffInfo" label="Where and when to bring food and clothes">
        <input className="field__input" id="dropOffInfo" name="dropOffInfo" defaultValue={o?.dropOffInfo ?? ""} />
      </Field>

      <Field name="reasons" label="Why it matters" hint="One per line, as: Title | Text">
        <textarea className="field__input" id="reasons" name="reasons" rows={4} defaultValue={formatTitled(titledList(o?.reasons))} />
      </Field>
      <Field name="steps" label="What to expect on the day" hint="One step per line, as: Title | Text">
        <textarea className="field__input" id="steps" name="steps" rows={4} defaultValue={formatTitled(titledList(o?.steps))} />
      </Field>
      <Field name="eligibility" label="Who can give blood" hint="One per line. Leave empty if there is no blood drive." half>
        <textarea className="field__input" id="eligibility" name="eligibility" rows={5} defaultValue={o?.eligibility.join("\n")} />
      </Field>
      <Field name="prepare" label="Before you come" hint="One per line." half>
        <textarea className="field__input" id="prepare" name="prepare" rows={5} defaultValue={o?.prepare.join("\n")} />
      </Field>
      <Field name="faq" label="Questions and answers" hint="One per line, as: Question | Answer">
        <textarea className="field__input" id="faq" name="faq" rows={6} defaultValue={formatTitled(titledList(o?.faq))} />
      </Field>

      <FrenchFields fields={FRENCH} value={o?.fr} idPrefix="outreach" />

      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit">
          {o ? "Save outreach" : "Create outreach"}
        </button>
      </div>
    </form>
  );
}
