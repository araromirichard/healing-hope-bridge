"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { type FormState, submitGetInvolved } from "@/app/(site)/get-involved/actions";
import { BLOOD_GROUPS, INTENTS, INTENT_LABELS, type Intent } from "@/lib/validation";

type Props = {
  teams: { id: string; name: string }[];
  /** Blood pledges need an open outreach. */
  canPledgeBlood: boolean;
  initialIntents?: Intent[];
};

export function GetInvolvedForm({ teams, canPledgeBlood, initialIntents = [] }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitGetInvolved, {});
  const [intents, setIntents] = useState<Intent[]>(initialIntents.filter((i) => canPledgeBlood || i !== "blood"));
  const [healthPro, setHealthPro] = useState(false);

  const v = (name: string) => (typeof state.values?.[name] === "string" ? (state.values[name] as string) : "");
  const error = (name: string) => state.errors?.[name];
  const has = (intent: Intent) => intents.includes(intent);
  const toggle = (intent: Intent) => setIntents((prev) => (prev.includes(intent) ? prev.filter((i) => i !== intent) : [...prev, intent]));
  const options = INTENTS.filter((i) => canPledgeBlood || i !== "blood");

  return (
    <form className="pledge__form" action={action} noValidate>
      {state.message && (
        <p className="notice pledge__notice" role="alert">
          {state.message}
        </p>
      )}

      <div className="field">
        <label className="field__label" htmlFor="fullName">
          Full name
        </label>
        <input className={error("fullName") ? "field__input field__input--invalid" : "field__input"} id="fullName" name="fullName" type="text" autoComplete="name" defaultValue={v("fullName")} required />
        {error("fullName") && <p className="field__error">{error("fullName")}</p>}
      </div>

      <div className="field field--half">
        <label className="field__label" htmlFor="phone">
          Phone number
        </label>
        <input className={error("phone") ? "field__input field__input--invalid" : "field__input"} id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" defaultValue={v("phone")} required />
        {error("phone") && <p className="field__error">{error("phone")}</p>}
      </div>

      <div className="field field--half">
        <label className="field__label" htmlFor="email">
          Email <span className="field__optional">(optional)</span>
        </label>
        <input className={error("email") ? "field__input field__input--invalid" : "field__input"} id="email" name="email" type="email" autoComplete="email" defaultValue={v("email")} />
        {error("email") && <p className="field__error">{error("email")}</p>}
      </div>

      <fieldset className="field choice">
        <legend className="field__label">
          I want to <span className="field__optional">(choose all that apply)</span>
        </legend>
        <div className="choice__grid">
          {options.map((intent) => (
            <label className="choice__option" key={intent}>
              <input type="checkbox" name="intents" value={intent} checked={has(intent)} onChange={() => toggle(intent)} />
              <span>{INTENT_LABELS[intent]}</span>
            </label>
          ))}
        </div>
        {!canPledgeBlood && <p className="field__hint">Blood pledges open when the next donation drive is announced.</p>}
        {error("intents") && <p className="field__error">{error("intents")}</p>}
      </fieldset>

      {has("blood") && (
        <>
          <div className="field field--half">
            <label className="field__label" htmlFor="bloodGroup">
              Blood group <span className="field__optional">(if you know it)</span>
            </label>
            <select className="field__input" id="bloodGroup" name="bloodGroup" defaultValue={v("bloodGroup")}>
              <option value="">Not sure</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group}>{group}</option>
              ))}
            </select>
            {error("bloodGroup") && <p className="field__error">{error("bloodGroup")}</p>}
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="firstTimeDonor">
              First time giving blood?
            </label>
            <select className="field__input" id="firstTimeDonor" name="firstTimeDonor" defaultValue={v("firstTimeDonor")}>
              <option value="">Prefer not to say</option>
              <option value="yes">Yes, first time</option>
              <option value="no">No, I have donated before</option>
            </select>
          </div>
        </>
      )}

      {has("volunteer") && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="teamId">
              Which team would you like to join?
            </label>
            <select className="field__input" id="teamId" name="teamId" defaultValue={v("teamId")}>
              <option value="">Wherever I am needed</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>
          <label className="field field__check">
            <input type="checkbox" name="isHealthProfessional" checked={healthPro} onChange={(e) => setHealthPro(e.target.checked)} />
            <span>I am a health professional or counsellor</span>
          </label>
          {healthPro && (
            <div className="field">
              <label className="field__label" htmlFor="profession">
                Your field
              </label>
              <input className="field__input" id="profession" name="profession" type="text" placeholder="For example nurse, optometrist, counsellor" defaultValue={v("profession")} />
              {error("profession") && <p className="field__error">{error("profession")}</p>}
            </div>
          )}
          <div className="field">
            <label className="field__label" htmlFor="note">
              Anything we should know? <span className="field__optional">(optional)</span>
            </label>
            <textarea className="field__input" id="note" name="note" rows={2} defaultValue={v("note")} />
            {error("note") && <p className="field__error">{error("note")}</p>}
          </div>
        </>
      )}

      {has("food") && (
        <div className="field">
          <label className="field__label" htmlFor="foodDetails">
            Food items: what, and roughly how much? <span className="field__optional">(optional)</span>
          </label>
          <textarea className="field__input" id="foodDetails" name="foodDetails" rows={2} placeholder="For example 2 bags of rice, 1 carton of noodles" defaultValue={v("foodDetails")} />
          {error("foodDetails") && <p className="field__error">{error("foodDetails")}</p>}
        </div>
      )}

      {has("clothes") && (
        <div className="field">
          <label className="field__label" htmlFor="clothesDetails">
            Clothes: what, and roughly how much? <span className="field__optional">(optional)</span>
          </label>
          <textarea className="field__input" id="clothesDetails" name="clothesDetails" rows={2} placeholder="For example 1 bag of children’s clothes" defaultValue={v("clothesDetails")} />
          {error("clothesDetails") && <p className="field__error">{error("clothesDetails")}</p>}
        </div>
      )}

      {has("cash") && (
        <div className="field">
          <label className="field__label" htmlFor="cashAmount">
            Amount in naira <span className="field__optional">(optional)</span>
          </label>
          <input className={error("cashAmount") ? "field__input field__input--invalid" : "field__input"} id="cashAmount" name="cashAmount" type="text" inputMode="numeric" placeholder="For example 10000" defaultValue={v("cashAmount")} />
          <p className="field__hint">
            No payment is taken here. Cash gifts go by bank transfer: <Link href="/give#cash">see the account details</Link>.
          </p>
          {error("cashAmount") && <p className="field__error">{error("cashAmount")}</p>}
        </div>
      )}

      {/* Hidden from people; bots that fill it in are rejected. */}
      <div className="field__trap" aria-hidden="true">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="consent" defaultChecked={v("consent") === "on"} required />
          <span>
            I agree that Healing &amp; Hope Bridge may keep these details and contact me about this. <Link href="/privacy">Privacy notice</Link>
          </span>
        </label>
        {error("consent") && <p className="field__error">{error("consent")}</p>}
        <label className="field__check">
          <input type="checkbox" name="futureContact" defaultChecked={v("futureContact") === "on"} />
          <span>Let me know about future outreaches too.</span>
        </label>
      </div>

      <button className="button button--primary button--large pledge__submit" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Count me in"}
      </button>
    </form>
  );
}
