import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeUrl, str } from "@/lib/form";
import { SETTING_KEYS, type SettingKey, getSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };

const URL_KEYS: SettingKey[] = ["facebookUrl", "instagramUrl", "youtubeUrl", "xUrl"];

async function saveSettings(form: FormData) {
  "use server";
  const admin = await requireAdmin("OWNER");
  const before = await getSettings();
  const changed: string[] = [];

  for (const key of SETTING_KEYS) {
    let value = str(form, key, key === "mostNeededItems" ? 2000 : 200);
    if (URL_KEYS.includes(key)) value = safeUrl(value) ?? "";
    if (key === "bankAccountNumber") value = value.replace(/\s/g, "");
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

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin("OWNER");
  const [settings, query] = await Promise.all([getSettings(), searchParams]);

  return (
    <>
      <header className="admin-head">
        <h1 className="admin-head__title">Settings</h1>
      </header>
      {query.error && <p className="notice">{query.error}</p>}
      {query.saved && <p className="notice notice--success">Saved.</p>}

      <form action={saveSettings}>
        {FIELDS.map((group) => (
          <section className="admin-card" key={group.title}>
            <h2 className="admin-card__title">{group.title}</h2>
            {group.hint && <p className="admin-card__hint">{group.hint}</p>}
            <div className="admin-form">
              {group.fields.map(([key, label, hint]) => (
                <div className="field field--half" key={key}>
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
    </>
  );
}
