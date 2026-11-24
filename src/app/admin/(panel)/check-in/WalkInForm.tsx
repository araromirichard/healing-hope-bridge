"use client";

import { startTransition, useActionState } from "react";
import { BLOOD_GROUPS } from "@/lib/validation";
import { type WalkInState, addWalkIn } from "./actions";

export function WalkInForm({ outreachId }: { outreachId: string }) {
  const [state, action, pending] = useActionState<WalkInState, FormData>(addWalkIn, {});
  const error = (name: string) => state.errors?.[name];

  // React resets a form after its action runs, which would wipe what the desk
  // typed whenever something needs correcting. Send it ourselves instead; the
  // key below still clears the form after each successful walk-in.
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    // The key clears the form after each successful walk-in.
    <form className="admin-form" action={action} onSubmit={submit} key={state.success ? state.message : "form"}>
      <input type="hidden" name="outreachId" value={outreachId} />
      {state.message && (
        <p className={state.success ? "notice notice--success field" : "notice field"} role="status">
          {state.message}
        </p>
      )}
      <div className="field field--half">
        <label className="field__label" htmlFor="walkin-name">
          Full name
        </label>
        <input className="field__input" id="walkin-name" name="fullName" type="text" required />
        {error("fullName") && <p className="field__error">{error("fullName")}</p>}
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="walkin-phone">
          Phone number
        </label>
        <input className="field__input" id="walkin-phone" name="phone" type="tel" inputMode="tel" required />
        {error("phone") && <p className="field__error">{error("phone")}</p>}
      </div>
      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="donor" defaultChecked />
          <span>Giving blood</span>
        </label>
        <label className="field__check">
          <input type="checkbox" name="volunteer" />
          <span>Volunteering</span>
        </label>
        {error("intents") && <p className="field__error">{error("intents")}</p>}
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="walkin-blood">
          Blood group
        </label>
        <select className="field__input" id="walkin-blood" name="bloodGroup">
          <option value="">Not sure</option>
          {BLOOD_GROUPS.map((group) => (
            <option key={group}>{group}</option>
          ))}
        </select>
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="walkin-first">
          First time giving blood?
        </label>
        <select className="field__input" id="walkin-first" name="firstTimeDonor">
          <option value="">Not asked</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </div>
      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="consent" required />
          <span>The person agreed to their details being kept for this outreach.</span>
        </label>
        {error("consent") && <p className="field__error">{error("consent")}</p>}
        <label className="field__check">
          <input type="checkbox" name="futureContact" />
          <span>They would like to hear about future outreaches.</span>
        </label>
      </div>
      <div className="admin-form__actions">
        <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add and check in"}
        </button>
      </div>
    </form>
  );
}
