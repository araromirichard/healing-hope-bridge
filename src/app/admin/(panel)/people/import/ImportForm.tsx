"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type ImportState, importGoogleForm } from "./actions";

type Props = { outreaches: { id: string; label: string }[]; selectedId?: string };

export function ImportForm({ outreaches, selectedId }: Props) {
  const [state, action, pending] = useActionState<ImportState, FormData>(importGoogleForm, {});
  const done = state.done;

  return (
    <>
      <form className="admin-form" action={action}>
        {state.message && (
          <p className="notice field" role="alert">
            {state.message}
          </p>
        )}
        <div className="field field--half">
          <label className="field__label" htmlFor="import-outreach">
            These answers are for
          </label>
          <select className="field__input" id="import-outreach" name="outreachId" defaultValue={selectedId} required>
            {outreaches.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field field--half">
          <label className="field__label" htmlFor="import-file">
            Responses file (.csv)
          </label>
          <input className="field__input" id="import-file" name="file" type="file" accept=".csv,text/csv" required />
        </div>
        <div className="field">
          <label className="field__check">
            <input type="checkbox" name="notify" />
            <span>Email each person their donor registration number (only those with an email address)</span>
          </label>
        </div>
        <div className="admin-form__actions">
          <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
            {pending ? "Importing…" : "Import answers"}
          </button>
        </div>
      </form>

      {done && (
        <div className="import-result" role="status">
          <p className="notice notice--success">
            Imported into {done.outreach}: {done.added} added, {done.updated} already on record and updated, {done.skipped.length} skipped. <Link href="/admin/people">See the People list</Link>
          </p>
          {done.skipped.length > 0 && (
            <div className="admin-table__wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Name</th>
                    <th>Why it was skipped</th>
                  </tr>
                </thead>
                <tbody>
                  {done.skipped.map((s) => (
                    <tr key={s.row}>
                      <td>{s.row}</td>
                      <td className="admin-table__strong">{s.name || "(no name)"}</td>
                      <td>{s.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
