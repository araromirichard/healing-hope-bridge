"use client";

import { useActionState } from "react";
import { type LoginState, login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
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
      <div className="field">
        <label className="field__label" htmlFor="password">
          Password
        </label>
        <input className="field__input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="button button--primary button--large" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
