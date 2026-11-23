"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type FormState, submitSubscribe } from "@/app/(site)/get-involved/actions";
import { useI18n } from "./I18nProvider";

export function SubscribeForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitSubscribe, {});
  const { m } = useI18n();
  const error = (name: string) => state.errors?.[name];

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
      <div className="field">
        <label className="field__label" htmlFor="contact">
          {m.stay.contact}
        </label>
        <input
          className={error("contact") ? "field__input field__input--invalid" : "field__input"}
          id="contact"
          name="contact"
          type="text"
          defaultValue={typeof state.values?.contact === "string" ? state.values.contact : ""}
          required
        />
        {error("contact") && <p className="field__error">{error("contact")}</p>}
      </div>
      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="consent" required />
          <span>
            {m.stay.consent} <Link href="/privacy">{m.common.privacyNotice}</Link>
          </span>
        </label>
        {error("consent") && <p className="field__error">{error("consent")}</p>}
      </div>
      <div className="field__trap" aria-hidden="true">
        <label htmlFor="website">{m.form.leaveEmpty}</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="button button--primary button--large pledge__submit" type="submit" disabled={pending}>
        {pending ? m.common.sending : m.stay.submit}
      </button>
    </form>
  );
}
