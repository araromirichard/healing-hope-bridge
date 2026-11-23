"use client";

import { useActionState } from "react";
import { type FormState, submitEnquiry } from "@/app/(site)/get-involved/actions";

const SUPPORT_TYPES = ["Financial support", "Medical supplies or services", "Food items", "Clothing", "Volunteers from our organisation", "Something else"];

export function EnquiryForm({ kind }: { kind: "PARTNER" | "CONTACT" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitEnquiry, {});
  const v = (name: string) => (typeof state.values?.[name] === "string" ? (state.values[name] as string) : "");
  const error = (name: string) => state.errors?.[name];
  const input = (name: string) => (error(name) ? "field__input field__input--invalid" : "field__input");

  if (state.success) {
    return (
      <div className="pledge__form">
        <p className="notice notice--success" role="status">
          {state.message}
        </p>
      </div>
    );
  }

  return (
    <form className="pledge__form" action={action} noValidate>
      {state.message && (
        <p className="notice pledge__notice" role="alert">
          {state.message}
        </p>
      )}
      <input type="hidden" name="kind" value={kind} />

      <div className="field">
        <label className="field__label" htmlFor="name">
          Your name
        </label>
        <input className={input("name")} id="name" name="name" type="text" autoComplete="name" defaultValue={v("name")} required />
        {error("name") && <p className="field__error">{error("name")}</p>}
      </div>

      {kind === "PARTNER" && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="organisation">
              Organisation
            </label>
            <input className={input("organisation")} id="organisation" name="organisation" type="text" autoComplete="organization" defaultValue={v("organisation")} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="supportType">
              How would you like to support?
            </label>
            <select className="field__input" id="supportType" name="supportType" defaultValue={v("supportType")}>
              <option value="">Please choose</option>
              {SUPPORT_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="field field--half">
        <label className="field__label" htmlFor="phone">
          Phone number
        </label>
        <input className={input("phone")} id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={v("phone")} />
        {error("phone") && <p className="field__error">{error("phone")}</p>}
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="email">
          Email
        </label>
        <input className={input("email")} id="email" name="email" type="email" autoComplete="email" defaultValue={v("email")} />
        {error("email") && <p className="field__error">{error("email")}</p>}
      </div>

      <div className="field">
        <label className="field__label" htmlFor="message">
          Message
        </label>
        <textarea className={input("message")} id="message" name="message" rows={5} defaultValue={v("message")} required />
        {error("message") && <p className="field__error">{error("message")}</p>}
      </div>

      <div className="field__trap" aria-hidden="true">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <button className="button button--primary button--large pledge__submit" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
