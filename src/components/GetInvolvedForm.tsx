"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { type FormState, submitGetInvolved } from "@/app/(site)/get-involved/actions";
import { BLOOD_GROUPS, GENOTYPES, INTENTS, type Intent, SEXES } from "@/lib/validation";
import { useI18n } from "./I18nProvider";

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
  const { m } = useI18n();
  const f = m.form;

  const v = (name: string) => (typeof state.values?.[name] === "string" ? (state.values[name] as string) : "");
  const error = (name: string) => state.errors?.[name];
  const has = (intent: Intent) => intents.includes(intent);
  const toggle = (intent: Intent) => setIntents((prev) => (prev.includes(intent) ? prev.filter((i) => i !== intent) : [...prev, intent]));
  const options = INTENTS.filter((i) => canPledgeBlood || i !== "blood");

  // React resets a form after its action runs, which unticks the checkboxes
  // this component controls while their follow-up questions stay open. With
  // JavaScript, send the form ourselves so nothing the visitor chose is lost;
  // without it, the plain form action still works.
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form className="pledge__form pledge__form--thirds" action={action} onSubmit={submit} noValidate>
      {state.message && (
        <p className="notice pledge__notice" role="alert">
          {state.message}
        </p>
      )}

      <div className="field">
        <label className="field__label" htmlFor="fullName">
          {f.fullName}
        </label>
        <input className={error("fullName") ? "field__input field__input--invalid" : "field__input"} id="fullName" name="fullName" type="text" autoComplete="name" defaultValue={v("fullName")} required />
        {error("fullName") && <p className="field__error">{error("fullName")}</p>}
      </div>

      <div className="field field--half">
        <label className="field__label" htmlFor="phone">
          {f.phone}
        </label>
        <input className={error("phone") ? "field__input field__input--invalid" : "field__input"} id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" defaultValue={v("phone")} required />
        {error("phone") && <p className="field__error">{error("phone")}</p>}
      </div>

      <div className="field field--half">
        <label className="field__label" htmlFor="email">
          {f.email} {!has("blood") && <span className="field__optional">{m.common.optional}</span>}
        </label>
        <input className={error("email") ? "field__input field__input--invalid" : "field__input"} id="email" name="email" type="email" autoComplete="email" defaultValue={v("email")} required={has("blood")} />
        {error("email") && <p className="field__error">{error("email")}</p>}
      </div>

      <div className="field field--third">
        <label className="field__label" htmlFor="sex">
          {f.sex}
        </label>
        <select className={error("sex") ? "field__input field__input--invalid" : "field__input"} id="sex" name="sex" defaultValue={v("sex")} required>
          <option value="">{f.choose}</option>
          {SEXES.map((sex) => (
            <option key={sex} value={sex}>
              {f.sexes[sex]}
            </option>
          ))}
        </select>
        {error("sex") && <p className="field__error">{error("sex")}</p>}
      </div>

      <div className="field field--short">
        <label className="field__label" htmlFor="age">
          {f.age} <span className="field__optional">{m.common.optional}</span>
        </label>
        <input className={error("age") ? "field__input field__input--invalid" : "field__input"} id="age" name="age" type="text" inputMode="numeric" maxLength={3} defaultValue={v("age")} />
        {error("age") && <p className="field__error">{error("age")}</p>}
      </div>

      <div className="field field--roomy">
        <label className="field__label" htmlFor="genotype">
          {f.genotype} <span className="field__optional">{m.common.optional}</span>
        </label>
        <select className="field__input" id="genotype" name="genotype" defaultValue={v("genotype")}>
          <option value="">{f.dontKnow}</option>
          {GENOTYPES.map((genotype) => (
            <option key={genotype}>{genotype}</option>
          ))}
        </select>
        {error("genotype") && <p className="field__error">{error("genotype")}</p>}
      </div>

      <fieldset className="field choice">
        <legend className="field__label">
          {f.iWantTo} <span className="field__optional">{f.chooseAll}</span>
        </legend>
        <div className="choice__grid">
          {options.map((intent) => (
            <label className="choice__option" key={intent}>
              <input type="checkbox" name="intents" value={intent} checked={has(intent)} onChange={() => toggle(intent)} />
              <span>{f.intents[intent]}</span>
            </label>
          ))}
        </div>
        {!canPledgeBlood && <p className="field__hint">{f.bloodClosed}</p>}
        {error("intents") && <p className="field__error">{error("intents")}</p>}
      </fieldset>

      {has("blood") && (
        <>
          <div className="field field--half">
            <label className="field__label" htmlFor="bloodGroup">
              {f.bloodGroup} <span className="field__optional">{f.ifKnown}</span>
            </label>
            <select className="field__input" id="bloodGroup" name="bloodGroup" defaultValue={v("bloodGroup")}>
              <option value="">{f.notSure}</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group}>{group}</option>
              ))}
            </select>
            {error("bloodGroup") && <p className="field__error">{error("bloodGroup")}</p>}
          </div>
          <div className="field field--half">
            <label className="field__label" htmlFor="firstTimeDonor">
              {f.firstTime}
            </label>
            <select className="field__input" id="firstTimeDonor" name="firstTimeDonor" defaultValue={v("firstTimeDonor")}>
              <option value="">{f.preferNot}</option>
              <option value="yes">{f.firstYes}</option>
              <option value="no">{f.firstNo}</option>
            </select>
          </div>
        </>
      )}

      {has("volunteer") && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="teamId">
              {f.team}
            </label>
            <select className="field__input" id="teamId" name="teamId" defaultValue={v("teamId")}>
              <option value="">{f.anyTeam}</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>
          <label className="field field__check">
            <input type="checkbox" name="isHealthProfessional" checked={healthPro} onChange={(e) => setHealthPro(e.target.checked)} />
            <span>{f.healthPro}</span>
          </label>
          {healthPro && (
            <div className="field">
              <label className="field__label" htmlFor="profession">
                {f.profession}
              </label>
              <input className="field__input" id="profession" name="profession" type="text" placeholder={f.professionHint} defaultValue={v("profession")} />
              {error("profession") && <p className="field__error">{error("profession")}</p>}
            </div>
          )}
          <div className="field">
            <label className="field__label" htmlFor="note">
              {f.note} <span className="field__optional">{m.common.optional}</span>
            </label>
            <textarea className="field__input" id="note" name="note" rows={2} defaultValue={v("note")} />
            {error("note") && <p className="field__error">{error("note")}</p>}
          </div>
        </>
      )}

      {has("food") && (
        <div className="field">
          <label className="field__label" htmlFor="foodDetails">
            {f.food} <span className="field__optional">{m.common.optional}</span>
          </label>
          <textarea className="field__input" id="foodDetails" name="foodDetails" rows={2} placeholder={f.foodHint} defaultValue={v("foodDetails")} />
          {error("foodDetails") && <p className="field__error">{error("foodDetails")}</p>}
        </div>
      )}

      {has("clothes") && (
        <div className="field">
          <label className="field__label" htmlFor="clothesDetails">
            {f.clothes} <span className="field__optional">{m.common.optional}</span>
          </label>
          <textarea className="field__input" id="clothesDetails" name="clothesDetails" rows={2} placeholder={f.clothesHint} defaultValue={v("clothesDetails")} />
          {error("clothesDetails") && <p className="field__error">{error("clothesDetails")}</p>}
        </div>
      )}

      {has("cash") && (
        <div className="field">
          <label className="field__label" htmlFor="cashAmount">
            {f.amount} <span className="field__optional">{m.common.optional}</span>
          </label>
          <input className={error("cashAmount") ? "field__input field__input--invalid" : "field__input"} id="cashAmount" name="cashAmount" type="text" inputMode="numeric" placeholder={f.amountHint} defaultValue={v("cashAmount")} />
          <p className="field__hint">
            {f.noPayment} <Link href="/give#cash">{f.seeAccount}</Link>.
          </p>
          {error("cashAmount") && <p className="field__error">{error("cashAmount")}</p>}
        </div>
      )}

      {/* Hidden from people; bots that fill it in are rejected. */}
      <div className="field__trap" aria-hidden="true">
        <label htmlFor="website">{f.leaveEmpty}</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="field">
        <label className="field__check">
          <input type="checkbox" name="consent" defaultChecked={v("consent") === "on"} required />
          <span>
            {f.consent} <Link href="/privacy">{m.common.privacyNotice}</Link>
          </span>
        </label>
        {error("consent") && <p className="field__error">{error("consent")}</p>}
        <label className="field__check">
          <input type="checkbox" name="futureContact" defaultChecked={v("futureContact") === "on"} />
          <span>{f.future}</span>
        </label>
      </div>

      <button className="button button--primary button--large pledge__submit" type="submit" disabled={pending}>
        {pending ? m.common.sending : f.submit}
      </button>
    </form>
  );
}
