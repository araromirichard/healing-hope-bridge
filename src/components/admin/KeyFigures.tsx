import type { ReactNode } from "react";
import type { keyFigures } from "@/lib/key-figures";
import { Bars } from "./Bars";

function Tile({ value, label, note }: { value: number | null; label: string; note?: string }) {
  return (
    <div className="admin-stats__tile">
      <span className="admin-stats__value">{value ?? "–"}</span>
      <span className="admin-stats__label">{label}</span>
      {note && <span className="admin-stats__note">{note}</span>}
    </div>
  );
}

const target = (goal: number | null, actual: number, minimum = false) => (goal === null ? "Target: not set" : `Target: ${minimum ? "at least " : ""}${goal}${actual >= goal ? " · reached" : ""}`);

/** The figures the team reports on: visitors, blood drive and volunteers. */
export function KeyFigures({ title, id, figures, children }: { title: string; id: string; figures: ReturnType<typeof keyFigures>; children?: ReactNode }) {
  const { visitors, donors, volunteers } = figures;
  return (
    <section className="admin-card" id={id}>
      <h2 className="admin-card__title">{title}</h2>

      <h3 className="admin-stats__heading">Outreach</h3>
      <div className="admin-stats">
        <Tile value={visitors.registered} label="Registered visitors" note={target(visitors.target, visitors.registered)} />
        <Tile value={visitors.breastExams} label="Breast exams" />
        <Tile value={visitors.eyeChecks} label="Eye checks" />
        <Tile value={visitors.glasses} label="Glasses given" />
      </div>

      <h3 className="admin-stats__heading">Blood drive</h3>
      <div className="admin-stats">
        <Tile value={donors.registered} label="Registered donors" />
        <Tile value={donors.donated} label="Gave blood" note={target(donors.target, donors.donated, true)} />
        <Tile value={donors.rejected} label="Rejected at screening" />
        <Tile value={donors.firstTime} label="First-time donors who gave" />
      </div>

      <div className="admin-grid">
        <div>
          <h3 className="admin-stats__heading">Visitors by age</h3>
          <Bars rows={[...visitors.ages, ...visitors.oldAges.map(([label, n]): [string, number] => [`${label} (old range)`, n]), ...(visitors.ageUnknown ? [["Not given", visitors.ageUnknown] as [string, number]] : [])]} />
          {visitors.oldAges.length > 0 && <p className="admin-card__hint">Old ranges were used at registration before these age groups were set. They cross two groups, so they are shown as recorded.</p>}
        </div>
        <div>
          <h3 className="admin-stats__heading">Volunteers by team: {volunteers.total} in total</h3>
          <Bars rows={volunteers.teams} />
        </div>
      </div>

      {children}
    </section>
  );
}
