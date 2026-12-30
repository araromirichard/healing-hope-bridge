"use client";

import { startTransition, useActionState, useState } from "react";
import { CancelButton } from "@/components/admin/Modal";
import { type LoginState, extendAccess, inviteUser, resendTemporaryPassword, updateUser } from "./actions";

/** The role picker's choices, as [value, label]. */
export type RoleOption = [string, string];

/** Runs a form's action without React clearing what was typed when something needs correcting. */
function useLoginAction(run: (state: LoginState, form: FormData) => Promise<LoginState>) {
  const [state, action, pending] = useActionState<LoginState, FormData>(run, {});
  const onSubmit = (event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startTransition(() => action(data));
  };
  return { error: state.error, pending, form: { action, onSubmit } };
}

const Problem = ({ text }: { text?: string }) =>
  text ? (
    <p className="notice field" role="alert">
      {text}
    </p>
  ) : null;

function RoleSelect({ roles, value, onChange }: { roles: RoleOption[]; value: string; onChange?: (value: string) => void }) {
  return (
    <select className="field__input" id="login-role" name="role" defaultValue={value} onChange={(event) => onChange?.(event.target.value)} required>
      {!value && <option value="">Choose a role</option>}
      {roles.map(([option, label]) => (
        <option key={option} value={option}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function AddLoginForm({ roles }: { roles: RoleOption[] }) {
  const { error, pending, form } = useLoginAction(inviteUser);
  return (
    <form className="admin-form" {...form}>
      <p className="admin-modal__hint field">They are emailed a welcome with a temporary password that works for 24 hours, and choose their own password when they first sign in.</p>
      <Problem text={error} />
      <div className="field field--half">
        <label className="field__label" htmlFor="login-email">
          Email
        </label>
        <input className="field__input" id="login-email" name="email" type="email" autoComplete="off" required />
      </div>
      <div className="field field--half">
        <label className="field__label" htmlFor="login-role">
          Role
        </label>
        <RoleSelect roles={roles} value={roles.find(([value]) => value.startsWith("team:"))?.[0] ?? ""} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="login-name">
          Name <span className="field__optional">(optional)</span>
        </label>
        <input className="field__input" id="login-name" name="name" autoComplete="off" maxLength={120} />
      </div>
      <div className="admin-form__actions admin-modal__actions">
        <CancelButton />
        <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create login and send welcome email"}
        </button>
      </div>
    </form>
  );
}

type Login = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  anyTime: boolean;
  /** The end of a running extension, for the date field. */
  extendedUntil: string | null;
  isSelf: boolean;
  /** Team roles are held to outreach-day hours; built-in roles are not. */
  hasHours: boolean;
};

export function EditLogin({ login, roles, page }: { login: Login; roles: RoleOption[]; page: number }) {
  const { error, pending, form } = useLoginAction(updateUser);
  const [role, setRole] = useState(login.role);
  return (
    <>
      <form className="admin-form" {...form}>
        <input type="hidden" name="id" value={login.id} />
        <input type="hidden" name="page" value={page} />
        <Problem text={error} />
        <div className="field field--half">
          <label className="field__label" htmlFor="login-name">
            Name
          </label>
          <input className="field__input" id="login-name" name="name" autoComplete="off" maxLength={120} defaultValue={login.name} required />
        </div>
        <div className="field field--half">
          <label className="field__label" htmlFor="login-email">
            Email
          </label>
          <input className="field__input" id="login-email" name="email" type="email" autoComplete="off" defaultValue={login.email} required />
        </div>
        <div className="field field--half">
          <label className="field__label" htmlFor="login-role">
            Role
          </label>
          <RoleSelect roles={roles} value={login.role} onChange={setRole} />
        </div>
        <div className="field field--half">
          <label className="field__label" htmlFor="login-password">
            New password <span className="field__optional">(leave empty to keep)</span>
          </label>
          <input className="field__input" id="login-password" name="password" type="password" autoComplete="new-password" minLength={12} />
        </div>
        <div className="field">
          <label className="field__check">
            <input type="checkbox" name="isActive" defaultChecked={login.isActive} />
            <span>Can sign in</span>
          </label>
          {role.startsWith("team:") && (
            <label className="field__check">
              <input type="checkbox" name="anyTime" defaultChecked={login.anyTime} />
              <span>Can sign in any time, not only 8 am to 4 pm on outreach days</span>
            </label>
          )}
        </div>
        <div className="admin-form__actions admin-modal__actions">
          <CancelButton />
          <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
      {!login.isSelf && login.hasHours && <ExtendForm login={login} page={page} />}
      {!login.isSelf && <ResendForm login={login} page={page} />}
    </>
  );
}

function ExtendForm({ login, page }: { login: Login; page: number }) {
  const { error, pending, form } = useLoginAction(extendAccess);
  return (
    <section className="admin-modal__section">
      <h3 className="admin-modal__subtitle">Extend access</h3>
      <p className="admin-modal__hint">Lets them use the dashboard outside outreach-day hours until the time you choose.</p>
      <form className="admin-form admin-form--inline" {...form}>
        <input type="hidden" name="id" value={login.id} />
        <input type="hidden" name="page" value={page} />
        <Problem text={error} />
        <div className="field">
          <label className="field__label" htmlFor="login-until">
            Extend access until (Lagos time)
          </label>
          <input className="field__input" id="login-until" name="until" type="datetime-local" defaultValue={login.extendedUntil ?? undefined} />
        </div>
        <button className="admin-button" type="submit" disabled={pending}>
          Extend access
        </button>
        {login.extendedUntil && (
          <button className="admin-button" type="submit" name="end" value="1" formNoValidate disabled={pending}>
            End extension
          </button>
        )}
      </form>
    </section>
  );
}

function ResendForm({ login, page }: { login: Login; page: number }) {
  const { error, pending, form } = useLoginAction(resendTemporaryPassword);
  return (
    <section className="admin-modal__section">
      <h3 className="admin-modal__subtitle">Temporary password</h3>
      <p className="admin-modal__hint">Emails them a new one that works for 24 hours. Their current password stops working and they are signed out.</p>
      <form {...form}>
        <input type="hidden" name="id" value={login.id} />
        <input type="hidden" name="page" value={page} />
        <Problem text={error} />
        <button className="admin-button" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send new temporary password"}
        </button>
      </form>
    </section>
  );
}
