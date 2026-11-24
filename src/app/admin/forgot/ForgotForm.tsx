"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type ResetState, requestReset } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestReset, {});

  if (state.done) {
    return (
      <div className="admin-login__form">
        <p className="notice notice--success" role="status">
          {state.message}
        </p>
        <Link className="button button--outline" href="/admin/login">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form className="admin-login__form" action={action}>
      {state.message && (
        <p className="notice" role="alert">
          {state.message}
        </p>
      )}
      <div className="field">
        <label className="field__label" htmlFor="email">
          Email
        </label>
        <input className="field__input" id="email" name="email" type="email" autoComplete="username" defaultValue={state.email ?? ""} required />
      </div>
      <button className="button button--primary button--large" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send me a link"}
      </button>
    </form>
  );
}
