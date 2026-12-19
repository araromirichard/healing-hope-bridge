"use client";

import { startTransition, useActionState } from "react";
import { AGE_RANGES, AGE_RANGE_LABELS, PATIENT_SERVICES, PATIENT_SERVICE_LABELS, SEXES, SEX_LABELS } from "@/lib/validation";
import { type PatientState, registerPatient } from "./actions";

export function PatientForm({ outreachId }: { outreachId: string }) {
  const [state, action, pending] = useActionState<PatientState, FormData>(registerPatient, {});
  const error = (name: string) => state.errors?.[name];

  // React resets a form after its action runs, which would wipe what was typed
  // whenever something needs correcting. Send it ourselves instead; the key
  // below still clears the form after each successful registration.
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  const text = (name: string, label: string, options: { optional?: boolean; type?: string; inputMode?: "tel" | "email"; autoComplete?: string } = {}) => (
    <div className="field field--half">
      <label className="field__label" htmlFor={`patient-${name}`}>
        {label} {options.optional && <span className="field__optional">(optional)</span>}
      </label>
      <input
        className="field__input"
        id={`patient-${name}`}
        name={name}
        type={options.type ?? "text"}
        inputMode={options.inputMode}
        autoComplete={options.autoComplete ?? "off"}
        required={!options.optional}
        aria-invalid={Boolean(error(name))}
      />
      {error(name) && <p className="field__error">{error(name)}</p>}
    </div>
  );

  return (
    <form className="admin-form" action={action} onSubmit={submit} key={state.success ? state.message : "form"}>
      <input type="hidden" name="outreachId" value={outreachId} />
      {state.message && (
        <p className={state.success ? "notice notice--success field" : "notice field"} role="status">
          {state.message}
        </p>
      )}
      {text("firstName", "First name")}
      {text("middleName", "Middle name", { optional: true })}
      {text("lastName", "Last name")}
      {text("phone", "Phone number", { type: "tel", inputMode: "tel" })}
      {text("email", "Email", { optional: true, type: "email", inputMode: "email" })}
      <div className="field">
        <label className="field__label" htmlFor="patient-address">
          Address <span className="field__optional">(optional)</span>
        </label>
        <input className="field__input" id="patient-address" name="address" type="text" autoComplete="off" maxLength={300} aria-invalid={Boolean(error("address"))} />
        {error("address") && <p className="field__error">{error("address")}</p>}
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="patient-sex">
          Gender
        </label>
        <select className="field__input" id="patient-sex" name="sex" required defaultValue="" aria-invalid={Boolean(error("sex"))}>
          <option value="" disabled>
            Choose
          </option>
          {SEXES.map((sex) => (
            <option key={sex} value={sex}>
              {SEX_LABELS[sex]}
            </option>
          ))}
        </select>
        {error("sex") && <p className="field__error">{error("sex")}</p>}
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="patient-age">
          Age range
        </label>
        <select className="field__input" id="patient-age" name="ageRange" required defaultValue="" aria-invalid={Boolean(error("ageRange"))}>
          <option value="" disabled>
            Choose
          </option>
          {AGE_RANGES.map((range) => (
            <option key={range} value={range}>
              {AGE_RANGE_LABELS[range]}
            </option>
          ))}
        </select>
        {error("ageRange") && <p className="field__error">{error("ageRange")}</p>}
      </div>
      <fieldset className="field">
        <legend className="field__label">Here for</legend>
        {PATIENT_SERVICES.map((service) => (
          <label className="field__check" key={service}>
            <input type="checkbox" name="services" value={service} />
            <span>{PATIENT_SERVICE_LABELS[service]}</span>
          </label>
        ))}
        {error("services") && <p className="field__error">{error("services")}</p>}
      </fieldset>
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
          {pending ? "Saving…" : "Register patient"}
        </button>
      </div>
    </form>
  );
}
