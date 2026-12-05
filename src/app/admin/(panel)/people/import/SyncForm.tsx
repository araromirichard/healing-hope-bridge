"use client";

import { useActionState } from "react";
import { type SyncState, saveFormSync } from "./actions";

type Props = { outreaches: { id: string; label: string }[]; outreachId: string; notify: boolean };

export function SyncForm({ outreaches, outreachId, notify }: Props) {
  const [state, action, pending] = useActionState<SyncState, FormData>(saveFormSync, {});

  return (
    <form className="admin-form" action={action}>
      {state.message && (
        <p className="notice field" role="alert">
          {state.message}
        </p>
      )}
      {state.saved && (
        <p className="notice notice--success field" role="status">
          Saved.
        </p>
      )}
      <div className="field field--half">
        <label className="field__label" htmlFor="sync-outreach">
          New answers go to
        </label>
        <select className="field__input" id="sync-outreach" name="outreachId" defaultValue={outreachId}>
          <option value="">Nowhere (automatic import off)</option>
          {outreaches.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="notify" defaultChecked={notify} />
          <span>Email each new person their donor registration number (only those with an email address)</span>
        </label>
      </div>
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
