import { formatDateCompact } from "@/lib/format";

type Option = { id: string; title: string; startsAt: Date };

/** Chooses which outreach a dashboard page is about. Plain GET form: works without JavaScript. */
export function OutreachPicker({ outreaches, selectedId, allowAll = false, hidden = {} }: { outreaches: Option[]; selectedId?: string; allowAll?: boolean; hidden?: Record<string, string> }) {
  return (
    <form className="admin-form admin-form--inline" method="get">
      {Object.entries(hidden).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <div className="field">
        <label className="field__label" htmlFor="outreach">
          Outreach
        </label>
        <select className="field__input" id="outreach" name="outreach" defaultValue={selectedId ?? "all"}>
          {allowAll && <option value="all">Everyone on record</option>}
          {outreaches.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title} · {formatDateCompact(o.startsAt)}
            </option>
          ))}
        </select>
      </div>
      <button className="admin-button" type="submit">
        Show
      </button>
    </form>
  );
}
