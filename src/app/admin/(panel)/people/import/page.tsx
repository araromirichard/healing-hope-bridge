import Link from "next/link";
import { pickOutreach } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getSyncSettings } from "@/lib/form-import";
import { formatDateCompact, formatDateTime } from "@/lib/format";
import { ImportForm } from "./ImportForm";
import { SyncForm } from "./SyncForm";

export const metadata = { title: "Import answers" };

export default async function ImportPage() {
  await requireAdmin("COORDINATOR");
  const { outreaches, selected } = await pickOutreach();
  const sync = await getSyncSettings();
  const options = outreaches.map((o) => ({ id: o.id, label: `${o.title} · ${formatDateCompact(o.startsAt)}` }));
  const connected = (process.env.GOOGLE_FORM_SYNC_SECRET ?? "").length >= 24;

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Import answers</h1>
          <p className="admin-head__sub">Bring in the people who answered the Google Form for the blood donation drive.</p>
        </div>
        <Link className="admin-button" href="/admin/people">
          Back to People
        </Link>
      </header>

      <section className="admin-card" id="automatic">
        <h2 className="admin-card__title">Automatic import from the Google Sheet</h2>
        {!connected ? (
          <p className="admin-card__hint">Not set up yet. A developer sets GOOGLE_FORM_SYNC_SECRET on the site and adds the script to the form&apos;s Google Sheet (see docs/google-form-sync.md).</p>
        ) : outreaches.length === 0 ? (
          <p className="admin-card__hint">Add an outreach first, so the answers have somewhere to go.</p>
        ) : (
          <>
            <p className="admin-card__hint">The Google Sheet sends new rows of its Donor Registrations tab here every few minutes, with the Donor ID each person was already emailed. While no outreach is chosen, they wait in the sheet and are sent once one is. Leave the email box unticked: the sheet already emails donors their ID.</p>
            <SyncForm outreaches={options} outreachId={sync.outreachId} notify={sync.notify} />
            {sync.last ? (
              <div className="import-sync" role="status">
                <p className="notice">
                  Last received {formatDateTime(new Date(sync.last.at))}: sheet rows {sync.last.firstRow}–{sync.last.lastRow} into {sync.last.outreach}, {sync.last.added} added, {sync.last.updated} already on record and updated.
                </p>
                {sync.last.skipped.length > 0 && (
                  <>
                    <p className="admin-card__hint">These rows could not be used. Correct them in the sheet, then import them with a downloaded file below.</p>
                    <div className="admin-table__wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Sheet row</th>
                            <th>Name</th>
                            <th>Why it was skipped</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sync.last.skipped.map((s) => (
                            <tr key={s.row}>
                              <td>{s.row}</td>
                              <td className="admin-table__strong">{s.name || "(no name)"}</td>
                              <td>{s.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="admin-card__hint">Nothing received from the sheet yet.</p>
            )}
          </>
        )}
      </section>

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">Import a downloaded file</h2>
        {outreaches.length === 0 ? (
          <p className="admin-card__hint">Add an outreach first, so the answers have somewhere to go.</p>
        ) : (
          <ImportForm outreaches={options} selectedId={selected?.id} />
        )}
      </section>

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">How it works</h2>
        <ul className="admin-card__list">
          <li>Answers sent automatically from the Google Sheet and answers in a downloaded file are handled the same way.</li>
          <li>To import by hand: in the Google Form, open Responses, then the three-dot menu, then &quot;Download responses (.csv)&quot;. Choose that file here.</li>
          <li>Everyone is added as a blood donor for the outreach chosen, with their age, sex, blood group and genotype, and is given a donor registration number (or keeps the one in the sheet).</li>
          <li>People are matched by phone number. Someone already on record is updated, not added twice, so it is safe to import the same answers again.</li>
          <li>Nobody is emailed unless you tick the box. Rows without a valid Nigerian phone number, or without the consent tick, are skipped and listed.</li>
        </ul>
      </section>
    </>
  );
}
