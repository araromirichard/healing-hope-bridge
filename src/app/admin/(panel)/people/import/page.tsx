import Link from "next/link";
import { pickOutreach } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { formatDateCompact } from "@/lib/format";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import answers" };

export default async function ImportPage() {
  await requireAdmin("COORDINATOR");
  const { outreaches, selected } = await pickOutreach();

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

      <section className="admin-card">
        <h2 className="admin-card__title">Google Form responses</h2>
        {outreaches.length === 0 ? (
          <p className="admin-card__hint">Add an outreach first, so the answers have somewhere to go.</p>
        ) : (
          <ImportForm outreaches={outreaches.map((o) => ({ id: o.id, label: `${o.title} · ${formatDateCompact(o.startsAt)}` }))} selectedId={selected?.id} />
        )}
      </section>

      <section className="admin-card admin-card--gap">
        <h2 className="admin-card__title">How it works</h2>
        <ul className="admin-card__list">
          <li>In the Google Form, open Responses, then the three-dot menu, then "Download responses (.csv)". Choose that file here.</li>
          <li>Everyone in the file is added as a blood donor for the outreach you pick, with their age, sex, blood group and genotype, and is given a donor registration number.</li>
          <li>People are matched by phone number. Someone already on record is updated, not added twice, so it is safe to import a newer download later.</li>
          <li>Nobody is emailed unless you tick the box. Rows without a valid Nigerian phone number, or without the consent tick, are skipped and listed.</li>
        </ul>
      </section>
    </>
  );
}
