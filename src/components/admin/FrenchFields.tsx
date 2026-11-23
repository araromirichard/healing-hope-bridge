import type { Prisma } from "@prisma/client";
import { formatTitled } from "@/lib/lines";
import { titledList } from "@/lib/outreach";

export type FrenchField = { name: string; label: string; kind: "text" | "long" | "lines" | "titled" };

/**
 * Optional French versions of a record's text, tucked into a fold so the
 * English form stays short. Inputs are named "fr_<field>"; anything left empty
 * falls back to English on the site.
 */
export function FrenchFields({ fields, value, idPrefix }: { fields: FrenchField[]; value: Prisma.JsonValue | null | undefined; idPrefix: string }) {
  const fr = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const current = (field: FrenchField): string => {
    const v = fr[field.name];
    if (field.kind === "titled") return formatTitled(titledList(v));
    if (field.kind === "lines") return Array.isArray(v) ? v.filter((line) => typeof line === "string").join("\n") : "";
    return typeof v === "string" ? v : "";
  };
  const filled = fields.filter((field) => current(field)).length;

  return (
    <details className="field french-fields">
      <summary className="french-fields__summary">
        French version <span className="field__optional">({filled} of {fields.length} filled in; empty ones show in English)</span>
      </summary>
      <div className="admin-form french-fields__body" lang="fr">
        {fields.map((field) => {
          const id = `${idPrefix}-fr-${field.name}`;
          return (
            <div className="field" key={field.name}>
              <label className="field__label" htmlFor={id}>
                {field.label}
              </label>
              {field.kind === "text" ? (
                <input className="field__input" id={id} name={`fr_${field.name}`} defaultValue={current(field)} />
              ) : (
                <textarea className="field__input" id={id} name={`fr_${field.name}`} rows={field.kind === "long" ? 3 : 5} defaultValue={current(field)} />
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}

export const NAME_AND_DESCRIPTION: FrenchField[] = [
  { name: "name", label: "Name", kind: "text" },
  { name: "description", label: "Description", kind: "long" },
];
