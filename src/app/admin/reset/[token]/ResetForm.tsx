"use client";

import { useActionState } from "react";
import { type ResetState, chooseNewPassword } from "../../forgot/actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(chooseNewPassword, {});
  return (
    <form className="admin-login__form" action={action}>
      {state.message && (
        <p className="notice" role="alert">
          {state.message}
        </p>
      )}
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label className="field__label" htmlFor="password">
          New password <span className="field__optional">(12 characters or more)</span>
        </label>
        <input className="field__input" id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="again">
          New password again
        </label>
        <input className="field__input" id="again" name="again" type="password" autoComplete="new-password" minLength={12} required />
      </div>
      <button className="button button--primary button--large" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
