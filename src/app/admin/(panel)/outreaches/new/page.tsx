import { OutreachForm } from "@/components/admin/OutreachForm";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "New outreach" };

export default async function NewOutreachPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin("COORDINATOR");
  const { error } = await searchParams;
  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">New outreach</h1>
          <p className="admin-head__sub">Save it as a draft first. You can add its services after saving.</p>
        </div>
      </header>
      {error && <p className="notice">{error}</p>}
      <section className="admin-card">
        <OutreachForm />
      </section>
    </>
  );
}
