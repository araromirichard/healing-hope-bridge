import { CanEdit } from "@/components/admin/CanEdit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin, requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeUrl, str } from "@/lib/form";
import { templates } from "@/lib/mail/templates";
import { PROVIDER_NAMES, mailProvider } from "@/lib/mail/transport";
import { parseAddresses, sendEmail, sendSms } from "@/lib/messaging";
import { normalisePhone } from "@/lib/phone";
import { SETTING_KEYS, type SettingKey, getSettings } from "@/lib/settings";
import { SITE_NAME } from "@/lib/site";
import { smsProvider } from "@/lib/sms";

export const metadata = { title: "Settings" };

const URL_KEYS: SettingKey[] = ["facebookUrl", "instagramUrl", "youtubeUrl", "xUrl"];

async function saveSettings(form: FormData) {
  "use server";
  const admin = await requireAdmin("owner");
  const before = await getSettings();
  const changed: string[] = [];

  for (const key of SETTING_KEYS) {
    let value = str(form, key, key === "mostNeededItems" ? 2000 : 200);
    if (URL_KEYS.includes(key)) value = safeUrl(value) ?? "";
    if (key === "bankAccountNumber") value = value.replace(/\s/g, "");
    // Only real addresses are kept, tidied into one list.
    if (key === "alertEmails") value = parseAddresses(value).join(", ");
    if (value !== before[key]) {
      changed.push(key);
      await db.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
    }
  }
  const account = str(form, "bankAccountNumber", 40).replace(/\s/g, "");
  if (account && !/^\d{10}$/.test(account)) redirect("/admin/settings?error=" + encodeURIComponent("Saved, but the account number does not look right: Nigerian account numbers have 10 digits. Please check it."));

  // Which settings changed is logged; the values are not.
  if (changed.length) await audit(admin.id, "settings-updated", "SiteSetting", null, changed.join(", "));
  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=1");
}

/** Sends a test email, so an Owner can confirm the connection before relying on it. */
async function sendTest(form: FormData) {
  "use server";
  const admin = await requireAdmin("owner");
  const to = parseAddresses(str(form, "to", 200))[0];
  if (!to) redirect("/admin/settings?error=" + encodeURIComponent("Enter an email address to send the test to."));
  const status = await sendEmail({ to, template: "test", content: templates.test({ sentBy: admin.name }) });
  await audit(admin.id, "test-email", "SiteSetting", null, status);
  const message =
    status === "sent"
      ? `Test email sent to ${to}. Check the inbox (and the spam folder).`
      : status === "failed"
        ? "The mail provider refused the test email. Check its settings; the reason is in the server log."
        : "Email is not connected yet, so the test was only recorded in the activity log.";
  redirect(`/admin/settings?${status === "sent" ? "note" : "error"}=${encodeURIComponent(message)}#email`);
}

/** Sends a test text, so an Owner can confirm BulkSMSLive works before relying on it. */
async function sendTestSms(form: FormData) {
  "use server";
  const admin = await requireAdmin("owner");
  const to = normalisePhone(str(form, "to", 30));
  if (!to) redirect("/admin/settings?error=" + encodeURIComponent("Enter a Nigerian phone number to send the test to.") + "#sms");
  const status = await sendSms({ recipient: to, template: "test", body: `Test message from ${SITE_NAME}, sent by ${admin.name}. If you can read this, the site can send texts.` });
  await audit(admin.id, "test-sms", "SiteSetting", null, status);
  const message =
    status === "sent"
      ? `Test text sent to ${to}.`
      : status === "failed"
        ? "BulkSMSLive refused the test text. Check the API key, sender name and units; the reason is in the server log."
        : "SMS is not connected yet, so the test was only recorded in the activity log.";
  redirect(`/admin/settings?${status === "sent" ? "note" : "error"}=${encodeURIComponent(message)}#sms`);
}

const FIELDS: { title: string; hint?: string; fields: [SettingKey, string, string?][] }[] = [
  {
    title: "Contact details",
    hint: "Shown in the footer and on the Contact page. Leave empty to hide.",
    fields: [
      ["contactPhone", "Phone"],
      ["contactWhatsapp", "WhatsApp number", "International format, for example 234 803 123 4567"],
      ["contactEmail", "Email"],
    ],
  },
  {
    title: "Team alerts",
    hint: "Who is emailed when someone signs up, pledges a gift or sends a message. One or more addresses, separated by commas. Leave empty for no alerts.",
    fields: [["alertEmails", "Send alerts to"]],
  },
  {
    title: "Social media",
    fields: [
      ["socialHandle", "Handle"],
      ["facebookUrl", "Facebook link"],
      ["instagramUrl", "Instagram link"],
      ["youtubeUrl", "YouTube link"],
      ["xUrl", "X link"],
    ],
  },
  {
    title: "Account for cash gifts",
    hint: "Use only the church’s official account, as given in writing by the church. Cash giving is offered on the site once all three are filled in. Every change here is recorded in the activity log.",
    fields: [
      ["bankAccountName", "Account name"],
      ["bankName", "Bank"],
      ["bankAccountNumber", "Account number"],
      ["bankNarration", "Narration to use", "A short word givers add to the transfer, for example HHB"],
    ],
  },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; note?: string }> }) {
  await requireViewer("owner");
  const [settings, query] = await Promise.all([getSettings(), searchParams]);
  const provider = mailProvider();

  return (
    <>
      <header className="admin-head">
        <h1 className="admin-head__title">Settings</h1>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">Saved.</p>}
      {query.note && <p className="notice notice--success">{query.note}</p>}

      <section className="admin-card" id="email">
        <h2 className="admin-card__title">Email</h2>
        <p className="admin-card__hint">
          {provider === "none"
            ? "Email is not connected. Confirmations, alerts, reminders and password-reset links are only recorded in the activity log until it is."
            : `Email is sent through ${PROVIDER_NAMES[provider]}, from ${process.env.MAIL_FROM}.`}
        </p>
        <CanEdit area="owner">
          <form className="admin-form admin-form--inline" action={sendTest}>
            <div className="field field--grow">
              <label className="field__label" htmlFor="test-to">
                Send a test email to
              </label>
              <input className="field__input" id="test-to" name="to" type="email" autoComplete="off" required />
            </div>
            <button className="admin-button" type="submit">
              Send test email
            </button>
          </form>
        </CanEdit>
      </section>

      <section className="admin-card" id="sms">
        <h2 className="admin-card__title">Text messages (SMS)</h2>
        <p className="admin-card__hint">
          {smsProvider() === "none"
            ? "SMS is not connected. Texts are only recorded in the activity log, for the team to call or text by hand. To connect BulkSMSLive, set BULKSMSLIVE_API_KEY and SMS_SENDER_NAME in the hosting settings."
            : `Texts are sent through BulkSMSLive, from ${process.env.SMS_SENDER_NAME}. Each text uses units on the BulkSMSLive account.`}
        </p>
        <CanEdit area="owner">
          <form className="admin-form admin-form--inline" action={sendTestSms}>
            <div className="field field--grow">
              <label className="field__label" htmlFor="test-sms-to">
                Send a test text to
              </label>
              <input className="field__input" id="test-sms-to" name="to" type="tel" inputMode="tel" autoComplete="off" required />
            </div>
            <button className="admin-button" type="submit">
              Send test text
            </button>
          </form>
        </CanEdit>
      </section>

      <CanEdit area="owner" locked>
        <form action={saveSettings}>
          {FIELDS.map((group) => (
            <section className="admin-card" key={group.title}>
              <h2 className="admin-card__title">{group.title}</h2>
              {group.hint && <p className="admin-card__hint">{group.hint}</p>}
              <div className="admin-form">
                {group.fields.map(([key, label, hint]) => (
                  <div className={group.fields.length === 1 ? "field" : "field field--half"} key={key}>
                    <label className="field__label" htmlFor={key}>
                      {label}
                    </label>
                    <input className="field__input" id={key} name={key} defaultValue={settings[key]} autoComplete="off" />
                    {hint && <p className="field__hint">{hint}</p>}
                  </div>
                ))}
              </div>
            </section>
          ))}
          <section className="admin-card">
            <h2 className="admin-card__title">Most-needed items</h2>
            <p className="admin-card__hint">One per line. Shown under “Ways to give”. Leave empty to hide.</p>
            <div className="field">
              <label className="visually-hidden" htmlFor="mostNeededItems">
                Most-needed items
              </label>
              <textarea className="field__input" id="mostNeededItems" name="mostNeededItems" rows={5} defaultValue={settings.mostNeededItems} />
            </div>
          </section>
          <button className="admin-button admin-button--primary" type="submit">
            Save settings
          </button>
        </form>
      </CanEdit>
    </>
  );
}
